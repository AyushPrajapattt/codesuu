import { getChatClient, getStreamClient } from "../lib/stream.js";
import Session from "../models/Session.js";
import ActivityLog from "../models/ActivityLog.js";
import { hashPassword, verifyPassword } from "../lib/passwordUtils.js";
import { logActivity, detectSuspiciousBehavior } from "../middleware/activityLogger.js";
import { checkSessionGeo } from "../middleware/geoRestriction.js";

// ── Content Moderation ────────────────────────────────────────────────────────
const THREAT_PATTERNS = [
  /\b(isis|isil|al[\s-]?qaeda|taliban|hamas|hezbollah|terror|jihad|behead|caliphate|bomb[\s]?mak|explosive[\s]?device|attack[\s]?plan|mass[\s]?kill|lone[\s]?wolf|manifesto|massacre[\s]?plan|genocide[\s]?plan|assassinat)\b/i,
  /\b(child[\s]?(porn|exploit|sex|abuse|molest)|lolita|underage[\s]?sex|minors[\s]?sex|csam)\b/i,
  /\b(white[\s]?power|ethnic[\s]?cleansing|racial[\s]?purity|exterminate[\s]?(race|group|ethnic))\b/i,
  /\b(drug[\s]?deal|sell[\s]?(heroin|meth|cocaine|fentanyl)|drug[\s]?traffick)\b/i,
  /\b(human[\s]?traffick|sex[\s]?traffick|forced[\s]?labor|slave[\s]?trade)\b/i,
];

function isProhibitedContent(text) {
  if (!text || typeof text !== "string") return false;
  return THREAT_PATTERNS.some(p => p.test(text));
}

function logViolation({ userId, clerkId, content, ip }) {
  console.error(`[SAFETY VIOLATION] userId=${userId} clerkId=${clerkId} ip=${ip} content="${content?.slice(0, 200)}" ts=${new Date().toISOString()}`);
}

async function runStreamTask(task, label) {
  try {
    await task();
  } catch (error) {
    console.warn(`[SessionController] Stream ${label} skipped: ${error.message}`);
  }
}

// ── Create Session ────────────────────────────────────────────────────────────
export async function createSession(req, res) {
  try {
    const {
      problem, difficulty = "easy", language = "javascript",
      maxParticipants = 10, description = "", tags = [],
      // Security options
      password, waitingRoomEnabled = false,
      e2eEnabled = false, geoRestriction,
    } = req.body;
    const userId  = req.user._id;
    const clerkId = req.user.clerkId;
    const ip      = req.ip || req.headers["x-forwarded-for"]?.split(",")[0];

    if (!problem) return res.status(400).json({ message: "Meeting name is required" });

    if (isProhibitedContent(problem) || isProhibitedContent(description)) {
      logViolation({ userId, clerkId, content: problem, ip });
      await logActivity({ req, userId, clerkId, action: "content_violation", severity: "critical", metadata: { content: problem.slice(0, 100) } });
      return res.status(403).json({ message: "This meeting name violates our community safety guidelines.", code: "CONTENT_VIOLATION" });
    }

    const capacity = Math.min(100, Math.max(2, parseInt(maxParticipants) || 10));
    const callId   = `session_${Date.now()}_${Math.random().toString(36).substring(7)}`;

    // Hash password if provided
    let passwordHash = null, passwordEnabled = false;
    if (password && password.trim().length > 0) {
      if (password.length < 4) return res.status(400).json({ message: "Meeting password must be at least 4 characters." });
      passwordHash    = await hashPassword(password);
      passwordEnabled = true;
    }

    const sessionData = {
      problem, difficulty, language, host: userId,
      callId, maxParticipants: capacity, description, tags,
      passwordHash, passwordEnabled,
      waitingRoomEnabled: Boolean(waitingRoomEnabled),
      e2eEnabled: Boolean(e2eEnabled),
    };

    // Geo restriction
    if (geoRestriction?.enabled && Array.isArray(geoRestriction.allowedCountries)) {
      sessionData.geoRestriction = { enabled: true, allowedCountries: geoRestriction.allowedCountries };
    }

    const session = await Session.create(sessionData);

    await runStreamTask(async () => {
      await getStreamClient().video.call("default", callId).getOrCreate({
        data: {
          created_by_id: clerkId,
          custom: { problem, difficulty, sessionId: session._id.toString(), maxParticipants: capacity, e2eEnabled: session.e2eEnabled, encryptionSalt: session.encryptionSalt },
        },
      });
    }, "video room setup");

    await runStreamTask(async () => {
      const channel = getChatClient().channel("messaging", callId, {
        name: `${problem} Session`,
        created_by_id: clerkId,
        members: [clerkId],
      });
      await channel.create();
    }, "chat channel setup");

    await logActivity({ req, userId, clerkId, action: "session_create", sessionId: session._id, metadata: { problem, language, capacity, passwordEnabled, waitingRoomEnabled, e2eEnabled } });

    res.status(201).json({ session });
  } catch (error) {
    console.log("Error in createSession:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Get active sessions ───────────────────────────────────────────────────────
export async function getActiveSessions(_, res) {
  try {
    const sessions = await Session.find({ status: "active" })
      .populate("host", "name profileImage email clerkId")
      .populate("participants", "name profileImage email clerkId")
      .sort({ createdAt: -1 }).limit(100)
      .select("-passwordHash -waitingRoom -encryptionSalt");
    res.status(200).json({ sessions });
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Get session by ID ─────────────────────────────────────────────────────────
export async function getSessionById(req, res) {
  try {
    const { id } = req.params;
    const session = await Session.findById(id)
      .populate("host", "name profileImage email clerkId")
      .populate("participants", "name profileImage email clerkId")
      .populate("waitingRoom.userId", "name profileImage clerkId")
      .select("-passwordHash");
    if (!session) return res.status(404).json({ message: "Session not found" });
    // Expose encryption salt to session members (for E2E key derivation)
    const isHostOrParticipant = session.host?.clerkId === req.user.clerkId ||
      session.participants?.some(p => p.clerkId === req.user.clerkId);
    const result = session.toObject();
    if (!isHostOrParticipant) delete result.encryptionSalt;
    res.status(200).json({ session: result });
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── My recent sessions ────────────────────────────────────────────────────────
export async function getMyRecentSessions(req, res) {
  try {
    const userId = req.user._id;

    const [directSessionRefs, interactionLogs] = await Promise.all([
      Session.find({
        status: { $in: ["active", "completed"] },
        $or: [{ host: userId }, { participants: userId }],
      })
        .select("_id")
        .lean(),
      ActivityLog.find({
        userId,
        action: { $in: ["session_create", "session_join", "session_leave", "session_end"] },
        sessionId: { $exists: true, $ne: null },
      })
        .sort({ createdAt: -1 })
        .limit(200)
        .select("sessionId createdAt")
        .lean(),
    ]);

    const lastInteractionBySession = new Map();

    for (const log of interactionLogs) {
      const sessionId = log.sessionId?.toString();
      if (!sessionId || lastInteractionBySession.has(sessionId)) continue;
      lastInteractionBySession.set(sessionId, log.createdAt);
    }

    for (const sessionRef of directSessionRefs) {
      const sessionId = sessionRef._id.toString();
      if (!lastInteractionBySession.has(sessionId)) {
        lastInteractionBySession.set(sessionId, null);
      }
    }

    const sessionIds = Array.from(lastInteractionBySession.keys());
    if (!sessionIds.length) {
      return res.status(200).json({ sessions: [] });
    }

    const sessions = await Session.find({
      _id: { $in: sessionIds },
      status: { $in: ["active", "completed"] },
    })
      .populate("host", "name profileImage email clerkId")
      .populate("participants", "name profileImage email clerkId")
      .select("-passwordHash -waitingRoom -encryptionSalt")
      .lean();

    const sessionsById = new Map(sessions.map((session) => [session._id.toString(), session]));
    const orderedSessions = sessionIds
      .map((sessionId) => sessionsById.get(sessionId))
      .filter(Boolean)
      .sort((a, b) => {
        const aSessionId = a._id.toString();
        const bSessionId = b._id.toString();
        const aTime = lastInteractionBySession.get(aSessionId) || a.updatedAt || a.createdAt;
        const bTime = lastInteractionBySession.get(bSessionId) || b.updatedAt || b.createdAt;
        return new Date(bTime).getTime() - new Date(aTime).getTime();
      })
      .slice(0, 50);

    res.status(200).json({ sessions: orderedSessions });
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Join Session (handles password + waiting room + geo) ──────────────────────
export async function joinSession(req, res) {
  try {
    const { id }     = req.params;
    const userId     = req.user._id;
    const clerkId    = req.user.clerkId;
    const { password } = req.body;
    const ip         = req.ip || req.headers["x-forwarded-for"]?.split(",")[0];

    const session = await Session.findById(id)
      .populate("host", "name profileImage clerkId")
      .populate("participants", "name profileImage clerkId");
    if (!session)                    return res.status(404).json({ message: "Session not found" });
    if (session.status !== "active") return res.status(400).json({ message: "Cannot join a completed session" });
    if (session.host.clerkId === clerkId) return res.status(400).json({ message: "Host cannot join their own session as participant" });

    // Geo check
    const geoCheck = await checkSessionGeo(session, ip);
    if (!geoCheck.allowed) {
      await logActivity({ req, userId, clerkId, action: "geo_blocked", severity: "warn", sessionId: session._id, metadata: { country: geoCheck.country } });
      return res.status(403).json({ message: `This meeting is restricted to certain regions. Your region (${geoCheck.country}) is not allowed.`, code: "GEO_RESTRICTED" });
    }

    // Password check
    if (session.passwordEnabled) {
      if (!password) return res.status(401).json({ message: "This meeting is password-protected.", code: "PASSWORD_REQUIRED" });
      const ok = await verifyPassword(password, session.passwordHash);
      if (!ok) {
        const { suspicious, note } = detectSuspiciousBehavior(ip, "password_fail");
        await logActivity({ req, userId, clerkId, action: "password_fail", severity: suspicious ? "critical" : "warn", sessionId: session._id, riskScore: suspicious ? 60 : 20, metadata: { suspicious, note } });
        return res.status(401).json({ message: "Incorrect meeting password.", code: "PASSWORD_WRONG" });
      }
    }

    const alreadyIn = session.participants.some(p => p._id.toString() === userId.toString());
    if (alreadyIn) return res.status(200).json({ session: session.toObject(), message: "Already in session" });

    if (session.participants.length >= session.maxParticipants)
      return res.status(409).json({ message: `Session is full (capacity: ${session.maxParticipants})` });

    // Waiting room
    if (session.waitingRoomEnabled) {
      const alreadyWaiting = session.waitingRoom.some(w => w.clerkId === clerkId && w.status === "waiting");
      if (alreadyWaiting) return res.status(202).json({ message: "In waiting room", code: "WAITING", position: session.waitingRoom.filter(w => w.status === "waiting").length });

      session.waitingRoom.push({
        userId, clerkId, name: req.user.name,
        image: req.user.profileImage, status: "waiting",
      });
      await session.save();
      return res.status(202).json({ message: "Added to waiting room", code: "WAITING", position: session.waitingRoom.filter(w => w.status === "waiting").length });
    }

    // Direct join
    session.participants.push(userId);
    await session.save();

    await runStreamTask(async () => {
      const channel = getChatClient().channel("messaging", session.callId);
      await channel.addMembers([clerkId]);
    }, "member add on join");

    await logActivity({ req, userId, clerkId, action: "session_join", sessionId: session._id });

    res.status(200).json({ session: session.toObject(), message: "Joined successfully" });
  } catch (error) {
    console.log("Error in joinSession:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Waiting Room: Admit or Deny ───────────────────────────────────────────────
export async function admitFromWaitingRoom(req, res) {
  try {
    const { id, targetClerkId } = req.params;
    const { action } = req.body; // "admit" | "deny"
    const userId = req.user._id;

    const session = await Session.findById(id);
    if (!session) return res.status(404).json({ message: "Session not found" });
    if (session.host.toString() !== userId.toString()) return res.status(403).json({ message: "Only host can manage waiting room" });

    const entry = session.waitingRoom.find(w => w.clerkId === targetClerkId && w.status === "waiting");
    if (!entry) return res.status(404).json({ message: "User not in waiting room" });

    if (action === "admit") {
      entry.status = "admitted";
      if (!session.participants.includes(entry.userId)) session.participants.push(entry.userId);
      await runStreamTask(async () => {
        const channel = getChatClient().channel("messaging", session.callId);
        await channel.addMembers([targetClerkId]);
      }, "member add from waiting room");
      await logActivity({ req, userId: req.user._id, clerkId: req.user.clerkId, action: "waiting_room_admit", sessionId: session._id, metadata: { targetClerkId } });
    } else {
      entry.status = "denied";
      await logActivity({ req, userId: req.user._id, clerkId: req.user.clerkId, action: "waiting_room_deny", sessionId: session._id, metadata: { targetClerkId } });
    }

    await session.save();
    res.json({ session: session.toObject(), message: action === "admit" ? "User admitted" : "User denied" });
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Host controls (host-only) ───────────────────────────────────────────────
export async function updateHostControls(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const source = (req.body?.hostControls && typeof req.body.hostControls === "object")
      ? req.body.hostControls
      : (req.body || {});

    const allowedKeys = ["lockEditor", "participantCanRun", "shareOutput", "lockLanguage"];
    const updates = {};

    for (const key of allowedKeys) {
      if (Object.prototype.hasOwnProperty.call(source, key)) {
        if (typeof source[key] !== "boolean") {
          return res.status(400).json({ message: `${key} must be boolean` });
        }
        updates[key] = source[key];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: "No valid host controls provided" });
    }

    const session = await Session.findById(id);
    if (!session) return res.status(404).json({ message: "Session not found" });
    if (session.host.toString() !== userId.toString()) {
      return res.status(403).json({ message: "Only host can update controls" });
    }

    const existing = session.hostControls?.toObject?.() || session.hostControls || {};
    session.hostControls = { ...existing, ...updates };
    await session.save();

    res.status(200).json({ hostControls: session.hostControls, message: "Host controls updated" });
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Remove participant (host-only) ────────────────────────────────────────────
export async function removeParticipant(req, res) {
  try {
    const { id, participantId } = req.params;
    const userId = req.user._id;
    const session = await Session.findById(id)
      .populate("participants", "clerkId");
    if (!session) return res.status(404).json({ message: "Session not found" });
    if (session.host.toString() !== userId.toString())
      return res.status(403).json({ message: "Only host can remove participants" });

    // participantId may be a MongoDB ObjectId OR a clerkId string — support both
    const isObjectId = /^[a-f0-9]{24}$/i.test(participantId);
    let removedClerkId;
    if (isObjectId) {
      const target = session.participants.find(p => p._id.toString() === participantId);
      removedClerkId = target?.clerkId;
      session.participants = session.participants.filter(p => p._id.toString() !== participantId);
    } else {
      // It's a clerkId
      const target = session.participants.find(p => p.clerkId === participantId);
      removedClerkId = target?.clerkId;
      session.participants = session.participants.filter(p => p.clerkId !== participantId);
    }

    await session.save();

    // Also remove from Stream chat channel
    if (removedClerkId) {
      try {
        await getChatClient().channel("messaging", session.callId).removeMembers([removedClerkId]);
      } catch (e) { console.warn("Stream remove member:", e.message); }
    }

    await logActivity({ req, userId, clerkId: req.user.clerkId, action: "participant_remove", sessionId: session._id, metadata: { removedId: participantId } });
    res.status(200).json({ session, message: "Participant removed" });
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Leave session (participant self-exit) ─────────────────────────────────────
export async function leaveSession(req, res) {
  try {
    const { id } = req.params;
    const userId  = req.user._id;
    const clerkId = req.user.clerkId;

    const session = await Session.findById(id);
    if (!session) return res.status(404).json({ message: "Session not found" });

    // Host cannot "leave" — they must end the session
    if (session.host.toString() === userId.toString())
      return res.status(400).json({ message: "Host cannot leave. Use End Meeting to close the session." });

    session.participants = session.participants.filter(p => p.toString() !== userId.toString());
    await session.save();

    // Remove from Stream chat channel
    try {
      await getChatClient().channel("messaging", session.callId).removeMembers([clerkId]);
    } catch (e) { console.warn("Stream leave channel:", e.message); }

    await logActivity({ req, userId, clerkId, action: "session_leave", sessionId: session._id });
    res.status(200).json({ message: "Left session" });
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── End session ───────────────────────────────────────────────────────────────
export async function endSession(req, res) {
  try {
    const { id }  = req.params;
    const userId  = req.user._id;
    const session = await Session.findById(id);
    if (!session) return res.status(404).json({ message: "Session not found" });
    if (session.host.toString() !== userId.toString()) return res.status(403).json({ message: "Only host can end the session" });
    if (session.status === "completed") return res.status(400).json({ message: "Session already completed" });

    try {
      await getStreamClient().video.call("default", session.callId).delete({ hard: true });
      await getChatClient().channel("messaging", session.callId).delete();
    } catch (e) { console.log("Stream cleanup:", e.message); }

    session.status = "completed";
    await session.save();
    await logActivity({ req, userId, clerkId: req.user.clerkId, action: "session_end", sessionId: session._id });
    res.status(200).json({ session, message: "Session ended" });
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Search sessions ───────────────────────────────────────────────────────────
export async function searchSessions(req, res) {
  try {
    const q = (req.query.q || "").trim();
    // Also support meetingCode lookup
    const code = (req.query.code || "").trim().toUpperCase();
    const filter = { status: "active" };
    if (code) filter.meetingCode = code;
    else if (q.length >= 2) filter.problem = { $regex: q, $options: "i" };
    else return res.status(400).json({ message: "Query too short" });

    const sessions = await Session.find(filter)
      .populate("host", "name profileImage email clerkId")
      .sort({ createdAt: -1 }).limit(20)
      .select("-passwordHash -waitingRoom -encryptionSalt");
    res.status(200).json({ sessions });
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error" });
  }
}

// ── Report session ────────────────────────────────────────────────────────────
export async function reportSession(req, res) {
  try {
    const { id } = req.params;
    const { reason, details } = req.body;
    const session = await Session.findById(id);
    if (!session) return res.status(404).json({ message: "Session not found" });
    await logActivity({
      req, userId: req.user._id, clerkId: req.user.clerkId,
      action: "session_report", severity: "critical",
      sessionId: session._id,
      metadata: { reason, details: details?.slice(0, 500), problem: session.problem },
    });
    res.status(200).json({ message: "Report received. Our Trust & Safety team will review this session." });
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error" });
  }
}
