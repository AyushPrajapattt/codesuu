/**
 * codesuu Session Violation Tracker
 *
 * Tracks per-user violation counts within a session.
 * After MAX_VIOLATIONS_BEFORE_KICK violations (blocked/critical),
 * the user is automatically kicked and an admin ban-request is filed.
 *
 * Architecture:
 *  - In-memory per browser tab (resets on page reload)
 *  - Persistent: violation counts written to backend via /moderation/report
 *  - Kick is performed by calling the Stream SDK call.leave() + reporting to admin
 */

import axiosInstance from "./axios";

// ── Configuration ─────────────────────────────────────────────────────────────
export const MAX_VIOLATIONS_BEFORE_KICK = 3;

// Which threat levels count as a "kick violation"
const KICK_LEVELS = new Set(["blocked", "critical"]);

// ── Per-session violation store ────────────────────────────────────────────────
// Map<sessionId_userId, ViolationRecord>
const store = new Map();

function key(sessionId, userId) {
  return `${sessionId}::${userId}`;
}

export function getViolationRecord(sessionId, userId) {
  return store.get(key(sessionId, userId)) || {
    count:       0,
    warnCount:   0,
    events:      [],
    kicked:      false,
    banRequested:false,
  };
}

export function recordViolation(sessionId, userId, { level, category, reason, content, source }) {
  const k   = key(sessionId, userId);
  const rec = store.get(k) || { count: 0, warnCount: 0, events: [], kicked: false, banRequested: false };

  const event = {
    ts:       Date.now(),
    level,
    category,
    reason,
    preview:  content?.slice(0, 100),
    source,
  };

  rec.events.push(event);

  if (KICK_LEVELS.has(level)) {
    rec.count++;
  } else {
    rec.warnCount++;
  }

  store.set(k, rec);

  return {
    record:          rec,
    shouldKick:      rec.count >= MAX_VIOLATIONS_BEFORE_KICK && !rec.kicked,
    violationsLeft:  Math.max(0, MAX_VIOLATIONS_BEFORE_KICK - rec.count),
  };
}

export function markKicked(sessionId, userId) {
  const k   = key(sessionId, userId);
  const rec = store.get(k);
  if (rec) { rec.kicked = true; store.set(k, rec); }
}

export function markBanRequested(sessionId, userId) {
  const k   = key(sessionId, userId);
  const rec = store.get(k);
  if (rec) { rec.banRequested = true; store.set(k, rec); }
}

export function clearSession(sessionId) {
  for (const k of store.keys()) {
    if (k.startsWith(`${sessionId}::`)) store.delete(k);
  }
}

// ── Backend: submit kick + ban-request report ─────────────────────────────────
/**
 * Called when a user hits MAX_VIOLATIONS_BEFORE_KICK.
 * Files a special "user_kicked" report to the backend with all violation events.
 */
export async function submitKickReport({ sessionId, userId, clerkId, userName, violations }) {
  try {
    const summary = violations.events
      .map((e, i) => `#${i+1} [${e.level}] ${e.category}: ${e.preview || "(no preview)"}`)
      .join(" | ");

    await axiosInstance.post("/moderation/report", {
      sessionId,
      context:        "user_kicked",
      threatLevel:    "critical",
      category:       "repeated_violations",
      reason:         `User kicked after ${violations.count} violation(s). Events: ${summary.slice(0, 400)}`,
      contentPreview: summary.slice(0, 500),
      detectedBy:     "ai",
      aiConfidence:   1.0,
      actionTaken:    "user_kicked",
      autoReported:   true,
      // Custom fields for admin ban UI
      kickedUserId:   userId,
      kickedClerkId:  clerkId,
      kickedUserName: userName,
      violationCount: violations.count,
    });
  } catch (err) {
    console.error("[ViolationTracker] Failed to submit kick report:", err.message);
  }
}

/**
 * Request admin to ban a user.
 * Called automatically after kick report is filed.
 */
export async function requestAdminBan({ clerkId, userName, sessionId, reason }) {
  try {
    await axiosInstance.post("/moderation/request-ban", {
      clerkId,
      userName,
      sessionId,
      reason,
    });
    console.log(`[ViolationTracker] Ban requested for ${userName} (${clerkId})`);
  } catch (err) {
    console.error("[ViolationTracker] Ban request failed:", err.message);
  }
}

/**
 * Full kick flow:
 * 1. Record kick in local store
 * 2. Submit kick report to backend
 * 3. Request admin ban
 * 4. Call the provided kickFn (e.g. Stream call.leave() + navigate)
 */
export async function executeKick({
  sessionId,
  userId,
  clerkId,
  userName,
  violations,
  kickFn,
}) {
  markKicked(sessionId, userId);
  markBanRequested(sessionId, userId);

  // Execute the kick FIRST so the user is removed immediately.
  // Backend calls run in background (fire-and-forget) after navigation.
  if (typeof kickFn === "function") {
    try {
      await kickFn();
    } catch (kickError) {
      console.warn("[ViolationTracker] Kick callback failed:", kickError?.message || kickError);
    }
  }

  // Fire-and-forget backend calls (non-blocking)
  submitKickReport({ sessionId, userId, clerkId, userName, violations }).catch(() => {});
  requestAdminBan({
    clerkId,
    userName,
    sessionId,
    reason: `Automatically kicked from session after ${violations.count} content violation(s): ${
      violations.events.map(e => e.category).join(", ")
    }`,
  }).catch(() => {});
}
