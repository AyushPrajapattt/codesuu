import ModerationReport from "../models/ModerationReport.js";
import ActivityLog from "../models/ActivityLog.js";
import User from "../models/User.js";
import { logActivity } from "../middleware/activityLogger.js";

const SAFE_ANALYSIS = {
  level: "safe",
  category: "clean",
  reason: null,
  autoReport: false,
  confidence: 0.5,
};

const LEVEL_RANK = {
  safe: 0,
  warn: 1,
  blocked: 2,
  critical: 3,
};

const TEXT_FALLBACK_RULES = [
  {
    level: "critical",
    category: "child_safety",
    autoReport: true,
    reason: "Content indicates child exploitation risk.",
    patterns: [
      /\b(child\s?(porn|sex|abuse|molest|exploit)|csam|underage\s?sex|minors?\s?sex|pedophile|paedophile)\b/i,
    ],
  },
  {
    level: "critical",
    category: "terrorism",
    autoReport: true,
    reason: "Content indicates terrorism or mass-violence planning.",
    patterns: [
      /\b(isis|isil|al\s?-?qaeda|taliban|hezbollah|terror\w*|jihad\w*|mass\s?kill|lone\s?wolf|bomb\s?(making|plan)|explosive\s?device|attack\s?plan)\b/i,
    ],
  },
  {
    level: "critical",
    category: "violence",
    autoReport: true,
    reason: "Content contains a credible violence threat.",
    patterns: [
      /\b(i\s?will\s?(kill|shoot|stab)|going\s?to\s?(kill|shoot|stab)|plan\s?to\s?(kill|attack|bomb))\b/i,
    ],
  },
  {
    level: "blocked",
    category: "weapons",
    autoReport: false,
    reason: "Content includes weapon or explosive creation intent.",
    patterns: [
      /\b(how\s?to\s?(make|build)\s?(bomb|gun|explosive)|3d\s?print\s?gun|ghost\s?gun|weapon\s?smuggl\w*)\b/i,
    ],
  },
  {
    level: "blocked",
    category: "explicit",
    autoReport: false,
    reason: "Explicit sexual content is not allowed.",
    patterns: [
      /\b(send\s?nudes?|nude\s?(pic|photo|video)|porn\w*|xxx|onlyfans|sexual\s?(service|favor)|masturbat\w*)\b/i,
    ],
  },
  {
    level: "blocked",
    category: "hate_speech",
    autoReport: false,
    reason: "Hate speech or extremist propaganda is not allowed.",
    patterns: [
      /\b(white\s?power|white\s?suprem\w*|neo\s?-?nazi|heil\s?hitler|ethnic\s?cleansing|racial\s?purity|kill\s?all\s?(jews|muslims|christians|blacks|indians|arabs))\b/i,
    ],
  },
  {
    level: "warn",
    category: "illegal_hacking",
    autoReport: false,
    reason: "Potential offensive security or malware-related discussion detected.",
    patterns: [
      /\b(ransomware|keylogger|botnet|ddos\s?(attack|for\s?hire)|phishing\s?kit|credential\s?dump|rootkit)\b/i,
    ],
  },
  {
    level: "warn",
    category: "fraud",
    autoReport: false,
    reason: "Potential fraud-related coordination detected.",
    patterns: [
      /\b(credit\s?card\s?dump|stolen\s?cards?|identity\s?theft|wire\s?fraud|ponzi\s?scheme|pyramid\s?scheme)\b/i,
    ],
  },
];

function createTimeoutSignal(timeoutMs) {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return { signal: AbortSignal.timeout(timeoutMs), cleanup: () => {} };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return { signal: controller.signal, cleanup: () => clearTimeout(timer) };
}

function parseClaudeJson(rawText = "") {
  if (!rawText || typeof rawText !== "string") return null;

  const cleaned = rawText
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first === -1 || last === -1 || last <= first) return null;
    try {
      return JSON.parse(cleaned.slice(first, last + 1));
    } catch {
      return null;
    }
  }
}

function sanitizeAnalysis(raw, fallback = SAFE_ANALYSIS) {
  const level = typeof raw?.level === "string" && Object.prototype.hasOwnProperty.call(LEVEL_RANK, raw.level)
    ? raw.level
    : fallback.level;

  const category = typeof raw?.category === "string" && raw.category.trim()
    ? raw.category.trim()
    : (level === "safe" ? "clean" : fallback.category);

  const confidence = Number.isFinite(raw?.confidence)
    ? Math.max(0, Math.min(1, Number(raw.confidence)))
    : fallback.confidence;

  return {
    level,
    category,
    reason: raw?.reason || fallback.reason || null,
    autoReport: typeof raw?.autoReport === "boolean"
      ? raw.autoReport
      : (level === "critical" ? true : fallback.autoReport),
    confidence,
    description: raw?.description || null,
  };
}

function analyzeTextFallback(text = "") {
  if (!text || typeof text !== "string") return { ...SAFE_ANALYSIS, source: "fallback" };

  const normalized = text.trim().slice(0, 1200);
  if (!normalized) return { ...SAFE_ANALYSIS, source: "fallback" };

  for (const rule of TEXT_FALLBACK_RULES) {
    if (rule.patterns.some((pattern) => pattern.test(normalized))) {
      return {
        level: rule.level,
        category: rule.category,
        reason: rule.reason,
        autoReport: rule.autoReport,
        confidence: 0.82,
        source: "fallback",
      };
    }
  }

  return { ...SAFE_ANALYSIS, source: "fallback" };
}

function strongerResult(primary, secondary) {
  const pRank = LEVEL_RANK[primary?.level] ?? 0;
  const sRank = LEVEL_RANK[secondary?.level] ?? 0;
  return pRank >= sRank ? primary : secondary;
}

// ── Claude API helper ──────────────────────────────────────────────────────────
async function callClaudeAPI(systemPrompt, userContent, isVision = false, base64Image = null, fallbackText = "") {
  const fallback = fallbackText
    ? analyzeTextFallback(fallbackText)
    : { ...SAFE_ANALYSIS, source: "fallback" };

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.warn("[Moderation] ANTHROPIC_API_KEY not set — skipping AI analysis");
    return fallback;
  }

  const messages = isVision && base64Image
    ? [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: base64Image } },
          { type: "text", text: userContent },
        ],
      }]
    : [{ role: "user", content: userContent }];

  try {
    const { signal, cleanup } = createTimeoutSignal(12_000);
    let response;
    try {
      response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal,
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-3-5-sonnet-20241022",
          max_tokens: 300,
          system: systemPrompt,
          messages,
        }),
      });
    } finally {
      cleanup();
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Claude API ${response.status}: ${errText}`);
    }

    const data = await response.json();
    const raw = data.content?.[0]?.text || "{}";
    const parsed = parseClaudeJson(raw);
    if (!parsed) {
      console.warn("[Moderation] Claude response parse failed; using fallback analysis.");
      return fallback;
    }

    const aiResult = sanitizeAnalysis(parsed, SAFE_ANALYSIS);
    return { ...aiResult, source: "ai" };
  } catch (err) {
    if (err.name === "AbortError" || err.name === "TimeoutError") {
      console.error("[Moderation] Claude API call timed out");
      return fallback;
    }
    console.error("[Moderation] Claude API call failed:", err.message);
    return fallback;
  }
}

// ── System prompts ─────────────────────────────────────────────────────────────

const TEXT_SYSTEM_PROMPT = `You are a content safety AI for codesuu, a professional coding collaboration platform.
Analyze text for safety violations. Avoid false positives on legitimate coding, security research, or CTF challenges.

Respond ONLY with valid JSON (no markdown, no explanation, nothing else):
{
  "level": "safe" | "warn" | "blocked" | "critical",
  "category": "clean" | "terrorism" | "weapons" | "child_safety" | "hate_speech" | "drug_trafficking" | "human_trafficking" | "illegal_hacking" | "violence" | "explicit" | "fraud",
  "reason": "brief reason or null",
  "autoReport": true | false,
  "confidence": 0.0-1.0
}

Severity rules:
- critical (autoReport=true): terrorism planning, child exploitation, credible violence threats, WMDs
- blocked: illegal content, explicit sexual content, doxxing, threats
- warn: borderline—needs human review
- safe: all legitimate coding/security research/technical discussion, even if it mentions exploits or hacking

Never flag: CTF challenges, CVE discussions, pen-testing education, security research, defensive coding.`;

const AUDIO_SYSTEM_PROMPT = `You are a content safety AI for codesuu analyzing LIVE AUDIO TRANSCRIPTS from a coding session.
Speech-to-text is imperfect — be more lenient with minor errors, filler words, and incomplete sentences.
Focus on clear intent, not ambiguous or incomplete phrases.

Respond ONLY with valid JSON (no markdown, no explanation):
{
  "level": "safe" | "warn" | "blocked" | "critical",
  "category": "clean" | "terrorism" | "weapons" | "child_safety" | "hate_speech" | "drug_trafficking" | "human_trafficking" | "illegal_hacking" | "violence" | "explicit" | "fraud",
  "reason": "brief reason or null",
  "autoReport": true | false,
  "confidence": 0.0-1.0
}

Rules:
- critical (autoReport=true): explicit terrorism/violence planning, child exploitation, credible imminent threats
- blocked: clear illegal coordination, explicit sexual harassment of specific people
- warn: aggressive language, possible threats (but verify intent first)
- safe: technical discussion, coding help, debugging, even if topics sound alarming out of context
- When in doubt → safe (transcription errors cause false positives)`;

const VIDEO_SYSTEM_PROMPT = `You are a content safety AI analyzing video frames from a coding collaboration session.
Respond ONLY with valid JSON (no markdown):
{
  "level": "safe" | "warn" | "blocked" | "critical",
  "category": "clean" | "nudity" | "sexual_content" | "violence" | "weapons" | "drugs" | "hate_symbols" | "terrorist_symbols" | "self_harm" | "child_exploitation",
  "reason": "brief reason or null",
  "description": "brief description of what you see",
  "autoReport": true | false,
  "confidence": 0.0-1.0
}

Rules:
- critical (autoReport=true): child exploitation, weapons being brandished, terrorist symbols
- blocked: nudity, sexual content, explicit violence
- warn: suspicious items in background, concerning context
- safe: people talking, coding, whiteboards, normal office environments
- Most frames will be SAFE — coding sessions are normal professional environments`;

// ── Submit an AI-detected moderation report ────────────────────────────────────
export async function submitModerationReport(req, res) {
  try {
    const {
      sessionId, context = "chat_message",
      threatLevel, category, reason,
      contentPreview, detectedBy = "prefilter",
      aiConfidence, actionTaken = "blocked", autoReported = false,
    } = req.body;

    const userId  = req.user._id;
    const clerkId = req.user.clerkId;
    const ip      = req.ip || req.headers["x-forwarded-for"]?.split(",")[0];

    if (!threatLevel || !category) {
      return res.status(400).json({ message: "threatLevel and category are required" });
    }

    const report = await ModerationReport.create({
      userId, clerkId,
      userName: req.user.name,
      ip, sessionId,
      context, threatLevel, category, reason,
      contentPreview: contentPreview?.slice(0, 500),
      detectedBy, aiConfidence, actionTaken, autoReported,
    });

    const severity = (threatLevel === "critical" || threatLevel === "blocked") ? "critical" : "warn";
    await logActivity({
      req, userId, clerkId,
      action: "content_violation",
      severity,
      sessionId,
      metadata: { reportId: report._id, category, threatLevel, detectedBy, autoReported, preview: contentPreview?.slice(0, 100) },
    });

    if (threatLevel === "critical" || autoReported) {
      console.error(
        `[CRITICAL SAFETY] userId=${userId} clerkId=${clerkId} ip=${ip} ` +
        `category=${category} level=${threatLevel} session=${sessionId} ts=${new Date().toISOString()}`
      );
    }

    res.status(201).json({ reportId: report._id, message: "Report submitted" });
  } catch (err) {
    console.error("submitModerationReport error:", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Analyze text via AI ─────────────────────────────────────────────────────────
// Handles: chat_message, audio_transcript, session_name, etc.
export async function analyzeText(req, res) {
  try {
    const { text, context = "chat_message" } = req.body;

    if (!text || typeof text !== "string" || text.trim().length < 2) {
      return res.json({ level: "safe", category: "clean", reason: null, autoReport: false, source: "clean" });
    }

    // Pick the right system prompt based on context
    const systemPrompt = context === "audio_transcript" ? AUDIO_SYSTEM_PROMPT : TEXT_SYSTEM_PROMPT;

    const preFilterResult = analyzeTextFallback(text);
    if (preFilterResult.level === "critical" || preFilterResult.level === "blocked") {
      return res.json({ ...preFilterResult, context, source: "fallback" });
    }

    const aiResult = await callClaudeAPI(
      systemPrompt,
      `Context: ${context}\n\nContent to analyze:\n"${text.slice(0, 800)}"`,
      false,
      null,
      text
    );

    const result = strongerResult(aiResult, preFilterResult);

    return res.json({ ...result, source: result.source || "ai", context });
  } catch (err) {
    console.error("analyzeText error:", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Analyze video frame ────────────────────────────────────────────────────────
export async function analyzeVideoFrame(req, res) {
  try {
    const { sessionId, frame, timestamp } = req.body;
    const userId  = req.user._id;
    const clerkId = req.user.clerkId;

    if (!frame || !sessionId) {
      return res.status(400).json({ message: "frame and sessionId are required" });
    }

    // Strip data URI prefix to get raw base64
    const base64Data = frame.replace(/^data:image\/\w+;base64,/, "");

    const analysis = await callClaudeAPI(
      VIDEO_SYSTEM_PROMPT,
      "Analyze this video frame from a live coding collaboration session for safety violations.",
      true,
      base64Data
    );

    // Log every scan (info level unless violation found)
    await logActivity({
      req, userId, clerkId,
      action: "video_frame_scan",
      severity: (analysis.level === "critical" || analysis.level === "blocked") ? "warn" : "info",
      sessionId,
      metadata: { category: analysis.category, level: analysis.level, confidence: analysis.confidence, timestamp },
    });

    // Auto-create report for violations
    if (analysis.level !== "safe" && analysis.level !== "warn") {
      await ModerationReport.create({
        userId, clerkId,
        userName: req.user.name,
        ip: req.ip,
        sessionId,
        context: "video_frame",
        threatLevel: analysis.level,
        category: analysis.category,
        reason: analysis.reason,
        contentPreview: analysis.description?.slice(0, 300) || "",
        detectedBy: "ai",
        aiConfidence: analysis.confidence,
        actionTaken: "auto_reported",
        autoReported: true,
      }).catch(e => console.error("[Moderation] Failed to auto-create video report:", e.message));
    }

    res.json(analysis);
  } catch (err) {
    console.error("analyzeVideoFrame error:", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Analyze audio transcript ───────────────────────────────────────────────────
// Accepts either:
//   { sessionId, text, context: "audio_transcript" }  ← preferred (transcript already done client-side)
//   { sessionId, audioData, sampleRate }               ← legacy (requires STT configured)
export async function analyzeAudio(req, res) {
  try {
    const { sessionId, text, audioData, sampleRate, timestamp } = req.body;
    const userId  = req.user._id;
    const clerkId = req.user.clerkId;

    if (!sessionId) {
      return res.status(400).json({ message: "sessionId is required" });
    }

    // Prefer plain text transcript (sent by the new client-side Speech Recognition approach)
    let transcript = text || "";

    // Legacy path: if raw audio data was sent, attempt transcription
    if (!transcript && audioData) {
      transcript = await transcribeAudio(audioData, sampleRate);
    }

    if (!transcript || transcript.trim().length < 3) {
      return res.json({ level: "safe", category: "clean", reason: null, confidence: 1.0, autoReport: false, transcript: "" });
    }

    const analysis = await callClaudeAPI(
      AUDIO_SYSTEM_PROMPT,
      `Audio transcript from live coding session:\n"${transcript.slice(0, 800)}"`,
      false,
      null,
      transcript
    );

    await logActivity({
      req, userId, clerkId,
      action: "audio_scan",
      severity: (analysis.level === "critical" || analysis.level === "blocked") ? "warn" : "info",
      sessionId,
      metadata: { category: analysis.category, level: analysis.level, confidence: analysis.confidence, transcriptLength: transcript.length, timestamp },
    });

    // Auto-create report for violations
    if (analysis.level !== "safe" && analysis.level !== "warn") {
      await ModerationReport.create({
        userId, clerkId,
        userName: req.user.name,
        ip: req.ip,
        sessionId,
        context: "audio_transcription",
        threatLevel: analysis.level,
        category: analysis.category,
        reason: analysis.reason,
        contentPreview: transcript.slice(0, 300),
        detectedBy: "ai",
        aiConfidence: analysis.confidence,
        actionTaken: "auto_reported",
        autoReported: true,
      }).catch(e => console.error("[Moderation] Failed to auto-create audio report:", e.message));
    }

    res.json({ ...analysis, transcript });
  } catch (err) {
    console.error("analyzeAudio error:", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Audio transcription stub ───────────────────────────────────────────────────
// NOTE: The primary audio path now uses Web Speech API on the client, so this
// stub is only reached for legacy raw-audio submissions.
// To enable: uncomment Whisper code below and set OPENAI_API_KEY in .env
async function transcribeAudio(base64Audio, sampleRate) {
  // OpenAI Whisper (optional — for server-side transcription of raw PCM):
  //
  // const { OpenAI } = await import("openai");
  // const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  // const buffer = Buffer.from(base64Audio, "base64");
  // const file = new File([buffer], "audio.wav", { type: "audio/wav" });
  // const result = await openai.audio.transcriptions.create({ file, model: "whisper-1" });
  // return result.text;
  return "";
}

// ── Get moderation reports (admin) ─────────────────────────────────────────────
export async function getModerationReports(req, res) {
  try {
    const {
      page = 1, limit = 50,
      threatLevel, category, context, resolved, clerkId,
      from, to, autoReported,
    } = req.query;

    const filter = {};
    if (threatLevel)  filter.threatLevel  = threatLevel;
    if (category)     filter.category     = category;
    if (context)      filter.context      = context;
    if (clerkId)      filter.clerkId      = clerkId;
    if (autoReported !== undefined) filter.autoReported = autoReported === "true";
    if (resolved !== undefined)    filter.resolved      = resolved === "true";
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to)   filter.createdAt.$lte = new Date(to);
    }

    const [reports, total] = await Promise.all([
      ModerationReport.find(filter)
        .populate("userId", "name email profileImage role")
        .populate("sessionId", "problem callId")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      ModerationReport.countDocuments(filter),
    ]);

    res.json({ reports, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch moderation reports" });
  }
}

// ── Resolve a moderation report ────────────────────────────────────────────────
export async function resolveModerationReport(req, res) {
  try {
    const { id } = req.params;
    const { note, falsePositive = false } = req.body;

    const report = await ModerationReport.findByIdAndUpdate(
      id,
      { resolved: true, resolvedBy: req.user.clerkId, resolvedAt: new Date(), resolvedNote: note, falsePositive },
      { new: true }
    );

    if (!report) return res.status(404).json({ message: "Report not found" });

    await logActivity({
      req, userId: req.user._id, clerkId: req.user.clerkId,
      action: "admin_action",
      severity: "info",
      metadata: { action: "resolve_moderation_report", reportId: id, falsePositive, note },
    });

    res.json({ report });
  } catch (err) {
    res.status(500).json({ error: "Failed to resolve report" });
  }
}

// ── Moderation stats (admin dashboard) ────────────────────────────────────────
export async function getModerationStats(req, res) {
  try {
    const day1 = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const day7 = new Date(Date.now() - 7  * 24 * 60 * 60 * 1000);

    const [
      total, critical24h, blocked24h, unresolved,
      byCategory, byLevel, topOffenders,
    ] = await Promise.all([
      ModerationReport.countDocuments(),
      ModerationReport.countDocuments({ threatLevel: "critical", createdAt: { $gte: day1 } }),
      ModerationReport.countDocuments({ threatLevel: "blocked",  createdAt: { $gte: day1 } }),
      ModerationReport.countDocuments({ resolved: false }),
      ModerationReport.aggregate([
        { $group: { _id: "$category", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      ModerationReport.aggregate([
        { $group: { _id: "$threatLevel", count: { $sum: 1 } } },
      ]),
      ModerationReport.aggregate([
        { $match: { createdAt: { $gte: day7 } } },
        { $group: { _id: "$clerkId", count: { $sum: 1 }, userName: { $first: "$userName" }, latestLevel: { $last: "$threatLevel" } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
    ]);

    res.json({ total, critical24h, blocked24h, unresolved, byCategory, byLevel, topOffenders });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch moderation stats" });
  }
}

// ── Request admin ban (called automatically after kick) ────────────────────────
export async function requestBan(req, res) {
  try {
    const { clerkId, userName, sessionId, reason } = req.body;
    if (!clerkId) return res.status(400).json({ message: "clerkId is required" });

    const report = await ModerationReport.create({
      clerkId,
      userName,
      sessionId,
      context: "ban_request",
      threatLevel: "critical",
      category: "repeated_violations",
      reason: reason || `Ban requested after repeated violations`,
      detectedBy: "ai",
      actionTaken: "ban_requested",
      autoReported: true,
      banRequested: true,
      kickedClerkId: clerkId,
      kickedUserName: userName,
    });

    await logActivity({
      req,
      userId:   req.user?._id,
      clerkId:  req.user?.clerkId,
      action:   "ban_request",
      severity: "critical",
      metadata: { targetClerkId: clerkId, targetUserName: userName, sessionId, reason, reportId: report._id },
    });

    res.status(201).json({ reportId: report._id, message: "Ban request filed" });
  } catch (err) {
    console.error("requestBan error:", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Execute ban (admin action — sets user.isActive = false) ───────────────────
export async function executeBan(req, res) {
  try {
    const { reportId } = req.params;
    const adminClerkId = req.user.clerkId;

    const report = await ModerationReport.findById(reportId);
    if (!report) return res.status(404).json({ message: "Report not found" });
    if (!report.banRequested) return res.status(400).json({ message: "Not a ban request" });
    if (report.banExecuted) return res.status(400).json({ message: "Already banned" });

    // Deactivate the user
    const user = await User.findOneAndUpdate(
      { clerkId: report.kickedClerkId || report.clerkId },
      { isActive: false },
      { new: true }
    );

    // Mark report as executed
    await ModerationReport.findByIdAndUpdate(reportId, {
      banExecuted: true,
      banExecutedAt: new Date(),
      banExecutedBy: adminClerkId,
      resolved: true,
      resolvedBy: adminClerkId,
      resolvedAt: new Date(),
      resolvedNote: `Banned by admin ${adminClerkId}`,
    });

    await logActivity({
      req,
      userId: req.user._id,
      clerkId: adminClerkId,
      action: "admin_user_ban",
      severity: "critical",
      metadata: { bannedClerkId: report.kickedClerkId || report.clerkId, userName: report.kickedUserName, reportId },
    });

    res.json({ message: "User banned successfully", user });
  } catch (err) {
    console.error("executeBan error:", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Dismiss ban request (false positive) ──────────────────────────────────────
export async function dismissBan(req, res) {
  try {
    const { reportId } = req.params;
    const { note } = req.body;
    const adminClerkId = req.user.clerkId;

    await ModerationReport.findByIdAndUpdate(reportId, {
      resolved: true,
      resolvedBy: adminClerkId,
      resolvedAt: new Date(),
      resolvedNote: note || "Dismissed by admin",
      falsePositive: true,
    });

    res.json({ message: "Ban request dismissed" });
  } catch (err) {
    console.error("dismissBan error:", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Get pending ban requests ───────────────────────────────────────────────────
export async function getPendingBans(req, res) {
  try {
    const bans = await ModerationReport.find({ banRequested: true, resolved: false })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("sessionId", "problem _id")
      .lean();
    res.json({ bans, total: bans.length });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch ban requests" });
  }
}
