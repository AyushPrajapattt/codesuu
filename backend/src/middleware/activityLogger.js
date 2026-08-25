// ── Activity Logger ──────────────────────────────────────────────────────────
import ActivityLog from "../models/ActivityLog.js";
import { lookupGeo } from "./geoRestriction.js";

export async function logActivity({
  req, userId, clerkId, userName,
  action, severity = "info", metadata = {},
  sessionId, riskScore = 0,
}) {
  try {
    const ip = req?.ip || req?.headers?.["x-forwarded-for"]?.split(",")[0]?.trim() || "unknown";
    const userAgent = req?.headers?.["user-agent"] || "";
    const geo = await lookupGeo(ip);

    await ActivityLog.create({
      userId, clerkId, userName, action, severity,
      ip, userAgent, country: geo.country, city: geo.city,
      sessionId, metadata, riskScore,
    });
  } catch (err) {
    // Logging must never break the request
    console.warn("Activity log error:", err.message);
  }
}

// ── Suspicious Behavior Detector ─────────────────────────────────────────────
// Tracks patterns per IP/user in memory, flags anomalies
const suspiciousTracker = new Map(); // key → { events: [], flagged: bool }

const SUSPICIOUS_PATTERNS = [
  { action: "password_fail",  threshold: 5,  windowMs: 300_000,  score: 40, note: "Brute-force password attempt" },
  { action: "captcha_fail",   threshold: 5,  windowMs: 300_000,  score: 30, note: "Repeated CAPTCHA failures" },
  { action: "otp_fail",       threshold: 3,  windowMs: 300_000,  score: 50, note: "OTP brute force" },
  { action: "code_execute",   threshold: 30, windowMs: 60_000,   score: 20, note: "Code execution spam" },
  { action: "session_create", threshold: 10, windowMs: 300_000,  score: 30, note: "Session creation spam" },
  { action: "session_join",   threshold: 20, windowMs: 300_000,  score: 20, note: "Session join spam" },
];

export function detectSuspiciousBehavior(ip, action) {
  const key = `${ip}:${action}`;
  const now = Date.now();
  let tracker = suspiciousTracker.get(key);
  if (!tracker) { tracker = { events: [] }; suspiciousTracker.set(key, tracker); }

  tracker.events.push(now);

  const pattern = SUSPICIOUS_PATTERNS.find(p => p.action === action);
  if (!pattern) return { suspicious: false, score: 0 };

  // Prune old events
  tracker.events = tracker.events.filter(t => now - t < pattern.windowMs);

  if (tracker.events.length >= pattern.threshold) {
    tracker.flagged = true;
    return { suspicious: true, score: pattern.score, note: pattern.note };
  }
  return { suspicious: false, score: 0 };
}

// Cleanup every 10 minutes
setInterval(() => suspiciousTracker.clear(), 600_000);
