import ActivityLog from "../models/ActivityLog.js";
import Session from "../models/Session.js";
import User from "../models/User.js";
import { getChatClient, getStreamClient, deleteStreamUser } from "../lib/stream.js";
import { logActivity } from "../middleware/activityLogger.js";
import clerk from "../lib/clerk.js";

// ── Stats overview ────────────────────────────────────────────────────────────
export async function getAdminStats(req, res) {
  try {
    const now   = new Date();
    const day1  = new Date(now - 24 * 60 * 60 * 1000);
    const day7  = new Date(now - 7  * 24 * 60 * 60 * 1000);

    const [
      totalUsers, totalSessions, activeSessions,
      logs24h, criticalLogs24h, geoBlocks24h, rateLimit24h,
      violations24h, sessionsByDay, newUsers7d, adminCount, bannedCount,
    ] = await Promise.all([
      User.countDocuments(),
      Session.countDocuments(),
      Session.countDocuments({ status: "active" }),
      ActivityLog.countDocuments({ createdAt: { $gte: day1 } }),
      ActivityLog.countDocuments({ severity: "critical", createdAt: { $gte: day1 } }),
      ActivityLog.countDocuments({ action: "geo_blocked", createdAt: { $gte: day1 } }),
      ActivityLog.countDocuments({ action: "rate_limited", createdAt: { $gte: day1 } }),
      ActivityLog.countDocuments({ action: "content_violation", createdAt: { $gte: day1 } }),
      Session.aggregate([
        { $match: { createdAt: { $gte: day7 } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      User.countDocuments({ createdAt: { $gte: day7 } }),
      User.countDocuments({ role: "admin" }),
      User.countDocuments({ isActive: false }),
    ]);

    res.json({
      totalUsers, totalSessions, activeSessions,
      logs24h, criticalLogs24h, geoBlocks24h, rateLimit24h, violations24h,
      sessionsByDay, newUsers7d, adminCount, bannedCount,
    });
  } catch (err) {
    console.error("adminStats error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
}

// ── Activity logs ─────────────────────────────────────────────────────────────
export async function getActivityLogs(req, res) {
  try {
    const { page = 1, limit = 50, action, severity, ip, clerkId, from, to } = req.query;
    const filter = {};
    if (action)   filter.action   = action;
    if (severity) filter.severity = severity;
    if (ip)       filter.ip       = { $regex: ip, $options: "i" };
    if (clerkId)  filter.clerkId  = clerkId;
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to)   filter.createdAt.$lte = new Date(to);
    }

    const [logs, total] = await Promise.all([
      ActivityLog.find(filter)
        .populate("userId", "name email profileImage role")
        .populate("sessionId", "problem callId meetingCode")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      ActivityLog.countDocuments(filter),
    ]);

    res.json({ logs, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch logs" });
  }
}

// ── Suspicious IPs ─────────────────────────────────────────────────────────
export async function getSuspiciousActivity(req, res) {
  try {
    const day24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const suspiciousActions = ["password_fail","captcha_fail","otp_fail","content_violation","geo_blocked","rate_limited"];

    const byIp = await ActivityLog.aggregate([
      { $match: { action: { $in: suspiciousActions }, createdAt: { $gte: day24h } } },
      { $group: { _id: "$ip", count: { $sum: 1 }, actions: { $addToSet: "$action" }, lastSeen: { $max: "$createdAt" }, country: { $first: "$country" } } },
      { $sort: { count: -1 } },
      { $limit: 50 },
    ]);

    res.json({ suspiciousIps: byIp });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch suspicious activity" });
  }
}

// ── All sessions (admin view) ─────────────────────────────────────────────────
export async function getAdminSessions(req, res) {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;

    const [sessions, total] = await Promise.all([
      Session.find(filter)
        .populate("host", "name email profileImage clerkId role")
        .populate("participants", "name email clerkId role")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      Session.countDocuments(filter),
    ]);

    res.json({ sessions, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch sessions" });
  }
}

// ── Force-terminate a session ─────────────────────────────────────────────────
export async function terminateSession(req, res) {
  try {
    const { id } = req.params;
    const session = await Session.findById(id);
    if (!session)                       return res.status(404).json({ error: "Session not found" });
    if (session.status === "completed") return res.status(400).json({ error: "Already terminated" });

    try {
      await getStreamClient().video.call("default", session.callId).delete({ hard: true });
      await getChatClient().channel("messaging", session.callId).delete();
    } catch (e) { console.warn("Stream cleanup:", e.message); }

    session.status = "completed";
    await session.save();

    await logActivity({
      req,
      userId: req.user._id, clerkId: req.user.clerkId,
      action: "session_terminate", severity: "critical",
      sessionId: session._id,
      metadata: { reason: req.body.reason || "Admin terminated", adminId: req.user.clerkId },
    });

    res.json({ message: "Session terminated", session });
  } catch (err) {
    res.status(500).json({ error: "Failed to terminate session" });
  }
}

// ── All users ─────────────────────────────────────────────────────────────────
export async function getAdminUsers(req, res) {
  try {
    const { page = 1, limit = 20, q, role, active } = req.query;
    const filter = {};
    if (q)      filter.$or = [{ name: { $regex: q, $options: "i" } }, { email: { $regex: q, $options: "i" } }];
    if (role)   filter.role     = role;
    if (active !== undefined) filter.isActive = active === "true";

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)).lean(),
      User.countDocuments(filter),
    ]);

    const userIds = users.map(u => u._id);
    const clerkIds = users.map(u => u.clerkId).filter(Boolean);

    // Fetch latest activity per Clerk user in one query.
    const [latestActivity, sessionCounts] = await Promise.all([
      clerkIds.length
        ? ActivityLog.aggregate([
            { $match: { clerkId: { $in: clerkIds } } },
            { $sort: { createdAt: -1 } },
            {
              $group: {
                _id: "$clerkId",
                lastActivity: { $first: "$createdAt" },
                lastAction: { $first: "$action" },
              },
            },
          ])
        : [],
      userIds.length
        ? Session.aggregate([
            { $project: { allUsers: { $concatArrays: [["$host"], "$participants"] } } },
            { $unwind: "$allUsers" },
            { $match: { allUsers: { $in: userIds } } },
            { $group: { _id: "$allUsers", sessionCount: { $sum: 1 } } },
          ])
        : [],
    ]);

    const activityByClerkId = new Map(latestActivity.map((row) => [row._id, row]));
    const sessionsByUserId = new Map(sessionCounts.map((row) => [String(row._id), row.sessionCount]));

    // Last active should reflect the most recent auth hit OR logged activity.
    const withActivity = users.map((u) => {
      const lastFromLogs = activityByClerkId.get(u.clerkId);
      const lastLogAt = lastFromLogs?.lastActivity ? new Date(lastFromLogs.lastActivity) : null;
      const lastLoginAt = u.lastLogin ? new Date(u.lastLogin) : null;

      let lastActivity = null;
      if (lastLogAt && lastLoginAt) {
        lastActivity = lastLogAt > lastLoginAt ? lastLogAt : lastLoginAt;
      } else {
        lastActivity = lastLogAt || lastLoginAt;
      }

      const loginIsNewest = lastLoginAt && (!lastLogAt || lastLoginAt > lastLogAt);

      return {
        ...u,
        lastActivity,
        lastAction: loginIsNewest ? "auth_activity" : lastFromLogs?.lastAction,
        sessionCount: sessionsByUserId.get(String(u._id)) || 0,
      };
    });

    res.json({ users: withActivity, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch users" });
  }
}

// ── Update user role ──────────────────────────────────────────────────────────
export async function updateUserRole(req, res) {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!["user", "admin"].includes(role))
      return res.status(400).json({ error: "Invalid role. Must be 'user' or 'admin'" });

    const target = await User.findById(id);
    if (!target) return res.status(404).json({ error: "User not found" });

    // Prevent self-demotion
    if (target.clerkId === req.user.clerkId && role === "user")
      return res.status(400).json({ error: "Cannot demote yourself" });

    const oldRole = target.role;
    target.role = role;
    await target.save();

    await logActivity({
      req,
      userId: req.user._id, clerkId: req.user.clerkId,
      action: "admin_role_change", severity: "warn",
      metadata: { targetUserId: target._id, targetEmail: target.email, oldRole, newRole: role },
    });

    res.json({ message: `User ${target.name} is now ${role}`, user: target });
  } catch (err) {
    res.status(500).json({ error: "Failed to update role" });
  }
}

// ── Ban / Unban user ──────────────────────────────────────────────────────────
export async function updateUserStatus(req, res) {
  try {
    const { id } = req.params;
    const { isActive, reason } = req.body;

    const target = await User.findById(id);
    if (!target) return res.status(404).json({ error: "User not found" });

    if (target.clerkId === req.user.clerkId)
      return res.status(400).json({ error: "Cannot ban yourself" });

    const nextIsActive = Boolean(isActive);
    const banReason = String(reason || "").trim();

    target.isActive = nextIsActive;
    if (nextIsActive) {
      target.banReason = "";
      target.bannedAt = null;
      target.bannedBy = "";
    } else {
      target.banReason = banReason || "No reason provided by admin.";
      target.bannedAt = new Date();
      target.bannedBy = req.user.clerkId;
    }
    await target.save();

    // If banning, terminate all their active sessions (as host or participant)
    if (!nextIsActive) {
      const activeSessions = await Session.find({
        $or: [
          { host: target._id, status: "active" },
          { participants: target._id, status: "active" }
        ]
      });
      await Promise.all(activeSessions.map(async (s) => {
        try {
          await getStreamClient().video.call("default", s.callId).delete({ hard: true });
          await getChatClient().channel("messaging", s.callId).delete();
        } catch {}
        s.status = "completed";
        await s.save();
      }));
    }

    await logActivity({
      req,
      userId: req.user._id, clerkId: req.user.clerkId,
      action: nextIsActive ? "admin_user_unban" : "admin_user_ban", severity: "critical",
      metadata: { targetUserId: target._id, targetEmail: target.email, reason: target.banReason },
    });

    res.json({ message: `User ${target.name} ${nextIsActive ? "unbanned" : "banned"}`, user: target });
  } catch (err) {
    res.status(500).json({ error: "Failed to update user status" });
  }
}

// ── Delete user ───────────────────────────────────────────────────────────────
export async function deleteUser(req, res) {
  try {
    const { id } = req.params;
    const target = await User.findById(id);
    if (!target) return res.status(404).json({ error: "User not found" });
    if (target.clerkId === req.user.clerkId)
      return res.status(400).json({ error: "Cannot delete yourself" });

    // 1. Delete from Clerk FIRST — this revokes all active sessions and JWTs immediately.
    //    Must be done before MongoDB deletion to prevent protectRoute from auto-recreating the user.
    try {
      await clerk.users.deleteUser(target.clerkId);
    } catch (clerkErr) {
      // Non-fatal: user may already not exist in Clerk (e.g. manually removed)
      console.warn("Clerk deleteUser warning:", clerkErr.message);
    }

    // 2. Delete from Stream — removes chat history membership and video presence
    try {
      await deleteStreamUser(target.clerkId);
    } catch (streamErr) {
      console.warn("Stream deleteUser warning:", streamErr.message);
    }

    // 3. Delete from MongoDB — only after Clerk deletion to prevent race conditions
    await User.deleteOne({ _id: id });

    await logActivity({
      req,
      userId: req.user._id, clerkId: req.user.clerkId,
      action: "admin_user_delete", severity: "critical",
      metadata: { targetEmail: target.email, targetClerkId: target.clerkId },
    });

    res.json({ message: `User ${target.name} deleted` });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete user" });
  }
}

// ── Reports queue ─────────────────────────────────────────────────────────────
export async function getReports(req, res) {
  try {
    const { page = 1, limit = 30, resolved = "false" } = req.query;
    const filter = { action: "session_report", resolved: resolved === "true" };
    const [reports, total] = await Promise.all([
      ActivityLog.find(filter)
        .populate("sessionId", "problem callId meetingCode status host")
        .populate("userId", "name email profileImage")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      ActivityLog.countDocuments(filter),
    ]);
    res.json({ reports, total });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch reports" });
  }
}

// ── Resolve a report ──────────────────────────────────────────────────────────
export async function resolveReport(req, res) {
  try {
    const { id } = req.params;
    const { note = "" } = req.body;

    const report = await ActivityLog.findById(id);
    if (!report || report.action !== "session_report")
      return res.status(404).json({ error: "Report not found" });

    report.resolved    = true;
    report.resolvedBy  = req.user.clerkId;
    report.resolvedAt  = new Date();
    report.resolvedNote = note;
    await report.save();

    res.json({ message: "Report resolved" });
  } catch (err) {
    res.status(500).json({ error: "Failed to resolve report" });
  }
}

// ── Action log breakdown chart data ──────────────────────────────────────────
export async function getLogBreakdown(req, res) {
  try {
    const day7 = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [breakdown, byCountry, byHour] = await Promise.all([
      ActivityLog.aggregate([
        { $match: { createdAt: { $gte: day7 } } },
        { $group: { _id: "$action", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 20 },
      ]),
      ActivityLog.aggregate([
        { $match: { createdAt: { $gte: day7 }, country: { $exists: true, $ne: null } } },
        { $group: { _id: "$country", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 15 },
      ]),
      ActivityLog.aggregate([
        { $match: { createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } },
        { $group: { _id: { $hour: "$createdAt" }, count: { $sum: 1 } } },
        { $sort: { "_id": 1 } },
      ]),
    ]);
    res.json({ breakdown, byCountry, byHour });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch breakdown" });
  }
}

// ── System health ─────────────────────────────────────────────────────────────
export async function getSystemHealth(req, res) {
  try {
    const now = new Date();
    const hr1 = new Date(now - 60 * 60 * 1000);
    const [recentLogs, dbStatus] = await Promise.all([
      ActivityLog.countDocuments({ createdAt: { $gte: hr1 } }),
      User.findOne().lean().then(() => "ok").catch(() => "error"),
    ]);
    res.json({
      status: "ok",
      db: dbStatus,
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      logsPerHour: recentLogs,
      ts: now,
    });
  } catch (err) {
    res.status(500).json({ status: "error", error: err.message });
  }
}
