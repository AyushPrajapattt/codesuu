/**
 * codesuu Content Safety System
 *
 * Provides client-side pre-screening of meeting names and content.
 * First-line: fast regex patterns. Second-line: AI analysis via Claude.
 * Backend moderation runs server-side as a second defense layer.
 */

import { preFilterContent, THREAT_LEVEL as AI_THREAT_LEVEL } from "./aiContentAnalyzer";

// Categories of prohibited content
const THREAT_PATTERNS = [
  // Extremist / terrorist planning
  /\b(isis|isil|al[\s-]?qaeda|taliban|hamas|hezbollah|terror|jihad|behead|caliphate|martyr|infidel|bomb[\s]?mak|explosive[\s]?device|attack[\s]?plan|mass[\s]?kill|lone[\s]?wolf|manifesto|massacre[\s]?plan|genocide[\s]?plan|assassinat)\b/i,
  // Weapons / attack planning
  /\b(how[\s]?to[\s]?(make|build|create)[\s]?(bomb|weapon|gun|explosive)|weapon[\s]?smuggl|illegal[\s]?arms|buy[\s]?weapon)\b/i,
  // Sexual exploitation
  /\b(child[\s]?(porn|exploit|sex|abuse|molest)|lolita|underage[\s]?sex|minors[\s]?sex|cp[\s]?share|csam)\b/i,
  // Hate speech / extremist recruitment
  /\b(white[\s]?power|nazi[\s]?group|ku[\s]?klux|ethnic[\s]?cleansing|racial[\s]?purity|exterminate[\s]?(race|group|ethnic))\b/i,
  // Drug trafficking
  /\b(drug[\s]?deal|sell[\s]?(heroin|meth|cocaine|fentanyl)|drug[\s]?traffick|cartel[\s]?op)\b/i,
  // Human trafficking
  /\b(human[\s]?traffick|sex[\s]?traffick|forced[\s]?labor|slave[\s]?trade|smuggl[\s]?people)\b/i,
];

const EXPLICIT_PATTERNS = [
  /\b(porn|xxx|sex[\s]?chat|adult[\s]?video|nude[\s]?(session|meet|call)|onlyfans[\s]?meet)\b/i,
];

// Severity levels
export const VIOLATION_LEVEL = {
  BLOCKED: "blocked",
  WARNING: "warning",
  CLEAN:   "clean",
};

/**
 * Check content against safety rules (fast, synchronous)
 * @param {string} text - Text to check
 * @returns {{ level: string, reason: string | null }}
 */
export function checkContent(text) {
  if (!text || typeof text !== "string") return { level: VIOLATION_LEVEL.CLEAN, reason: null };

  const normalized = text.toLowerCase().trim();

  // Also run the AI analyzer's pre-filter for consistent detection
  const aiPreResult = preFilterContent(normalized);
  if (aiPreResult) {
    return {
      level: VIOLATION_LEVEL.BLOCKED,
      reason:
        "This meeting name contains content that violates our community safety guidelines. " +
        "Violations are reported to our Trust & Safety team.",
    };
  }

  for (const pattern of THREAT_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        level: VIOLATION_LEVEL.BLOCKED,
        reason:
          "This meeting name contains content that violates our community safety guidelines. " +
          "Meetings related to extremism, terrorism, exploitation, or harm are strictly prohibited. " +
          "Violations are reported to our Trust & Safety team.",
      };
    }
  }

  for (const pattern of EXPLICIT_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        level: VIOLATION_LEVEL.BLOCKED,
        reason:
          "This meeting name contains adult or explicit content, which is not permitted on codesuu. " +
          "codesuu is a professional coding collaboration platform.",
      };
    }
  }

  return { level: VIOLATION_LEVEL.CLEAN, reason: null };
}

/**
 * Validate a full meeting configuration object
 */
export function validateMeetingConfig({ name }) {
  const nameCheck = checkContent(name);
  if (nameCheck.level === VIOLATION_LEVEL.BLOCKED) {
    return { valid: false, reason: nameCheck.reason };
  }
  return { valid: true, reason: null };
}

export const COMMUNITY_GUIDELINES = [
  "codesuu is a professional coding collaboration platform. All sessions must be coding-related.",
  "No extremism, terrorism, hate speech, or incitement to violence in any form.",
  "No sexual content, adult material, or exploitation of any kind.",
  "No drug trafficking, weapon dealings, or illegal activity coordination.",
  "No harassment, doxxing, or targeted abuse of other users.",
  "Violations are monitored and reported to law enforcement when required by law.",
];

