// ── Admin Guard Middleware ────────────────────────────────────────────────────
// Admin clerkIds are set in ENV: ADMIN_CLERK_IDS=id1,id2,id3

export function adminGuard(req, res, next) {
  const adminIds = (process.env.ADMIN_CLERK_IDS || "")
    .split(",").map(s => s.trim()).filter(Boolean);

  if (adminIds.length === 0) {
    return res.status(503).json({
      error: "Admin access not configured. Set ADMIN_CLERK_IDS in backend/.env",
    });
  }

  const clerkId = req.user?.clerkId;
  if (!clerkId || !adminIds.includes(clerkId)) {
    return res.status(403).json({ error: "Admin access denied." });
  }
  next();
}
