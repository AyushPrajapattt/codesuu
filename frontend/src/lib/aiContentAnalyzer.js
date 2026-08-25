/**
 * codesuu AI Content Analyzer v2 — uses threat dictionary + AI pipeline
 */
import axiosInstance from "./axios";
import { scanAgainstDictionary, getCategoryReason } from "./threatDictionary";

export const THREAT_LEVEL = { SAFE: "safe", WARN: "warn", BLOCKED: "blocked", CRITICAL: "critical" };

export const THREAT_CATEGORY = {
  TERRORISM: "terrorism", WEAPONS: "weapons", CHILD_SAFETY: "child_safety",
  HATE_SPEECH: "hate_speech", DRUG_TRAFFICKING: "drug_trafficking",
  HUMAN_TRAFFICKING: "human_trafficking", ILLEGAL_HACKING: "illegal_hacking",
  VIOLENCE: "violence", EXPLICIT: "explicit", SEXUAL_HARASSMENT: "sexual_harassment",
  SELF_HARM: "self_harm", FRAUD: "fraud", CLEAN: "clean",
};

export async function analyzeWithAI(text, context = "chat_message") {
  try {
    const { data } = await axiosInstance.post("/moderation/analyze-text", { text, context });
    return {
      level: data.level || THREAT_LEVEL.SAFE, category: data.category || THREAT_CATEGORY.CLEAN,
      reason: data.reason || null, autoReport: data.autoReport || false,
      confidence: data.confidence || 0.5, source: data.source || "ai",
    };
  } catch (err) {
    console.error("[AIAnalyzer] Backend error:", err.message);
    const fallback = preFilterContent(text);
    if (fallback) {
      return {
        level: fallback.level,
        category: fallback.category,
        reason: fallback.reason,
        autoReport: fallback.autoReport,
        confidence: 0.82,
        source: "dictionary",
      };
    }
    return {
      level: THREAT_LEVEL.SAFE,
      category: THREAT_CATEGORY.CLEAN,
      reason: null,
      autoReport: false,
      confidence: 0.5,
      source: "fallback",
    };
  }
}

export function preFilterContent(text) {
  if (!text || typeof text !== "string") return null;
  const hit = scanAgainstDictionary(text);
  if (!hit) return null;
  return {
    level: hit.level, category: hit.category,
    reason: hit.reason || getCategoryReason(hit.category),
    autoReport: hit.level === THREAT_LEVEL.CRITICAL, skipAI: false,
    matchedTerm: hit.matchedTerm,
  };
}

export async function analyzeContent(text, options = {}) {
  const { context = "chat_message", useAI = true } = options;
  if (!text || text.trim().length < 2) {
    return { level: THREAT_LEVEL.SAFE, category: THREAT_CATEGORY.CLEAN, reason: null, autoReport: false };
  }
  const dictResult = preFilterContent(text);
  if (dictResult) {
    let final = { ...dictResult, source: "dictionary" };
    if (useAI && dictResult.level === THREAT_LEVEL.CRITICAL) {
      try {
        const aiResult = await analyzeWithAI(text, context);
        final = { ...final, aiReason: aiResult.reason, aiCategory: aiResult.category, aiConfidence: aiResult.confidence };
      } catch (aiError) {
        console.debug("[AIAnalyzer] Optional AI enrichment failed:", aiError?.message || aiError);
      }
    }
    return final;
  }
  if (useAI && shouldSendToAI(text, context)) {
    const aiResult = await analyzeWithAI(text, context);
    return { ...aiResult, source: aiResult.source || "ai" };
  }
  return { level: THREAT_LEVEL.SAFE, category: THREAT_CATEGORY.CLEAN, reason: null, autoReport: false, source: "clean" };
}

function shouldSendToAI(text, context = "chat_message") {
  if (["chat_message", "audio_transcript", "session_name", "description"].includes(context)) {
    return true;
  }
  if (text.length > 120) return true;
  return /\b(kill|attack|bomb|hack|weapon|drug|illegal|steal|terror|sex|nude|exploit|trafficking|shoot|stab|harm|abuse|harass|racist|extremist)\b/i.test(text);
}

const sessionViolations = new Map();
export function trackViolation({ sessionId, userId, level, category, content }) {
  if (!sessionId || !userId) return;
  const k = `${sessionId}:${userId}`;
  const arr = sessionViolations.get(k) || [];
  arr.push({ ts: Date.now(), level, category, preview: content?.slice(0, 80) });
  if (arr.length > 50) arr.shift();
  sessionViolations.set(k, arr);
}
export function getUserViolationCount(sessionId, userId) {
  return (sessionViolations.get(`${sessionId}:${userId}`) || []).length;
}
export function clearSessionViolations(sessionId) {
  for (const k of sessionViolations.keys()) {
    if (k.startsWith(sessionId)) sessionViolations.delete(k);
  }
}
