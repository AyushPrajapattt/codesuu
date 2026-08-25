// ── Lightweight auth for code execution ─────────────────────────────────────
// Unlike protectRoute, this ONLY verifies the Clerk JWT is valid.
// It does NOT call Clerk admin APIs, does NOT upsert Stream, does NOT update lastLogin.
// It still checks Mongo user status so banned users cannot execute code.
import { requireAuth } from "@clerk/express";
import User from "../models/User.js";

export const lightAuth = [
  requireAuth(),
  async (req, res, next) => {
    try {
      const userId = req.auth?.()?.userId;
      if (!userId) return res.status(401).json({ success: false, error: "Not authenticated. Please sign in." });

      const user = await User.findOne({ clerkId: userId }).select("_id clerkId isActive banReason").lean();
      if (!user || user.isActive === false) {
        return res.status(403).json({
          success: false,
          error: "Your account has been suspended.",
          reason: user?.banReason || "No reason provided by admin.",
        });
      }

      req.clerkId = userId;
      next();
    } catch (error) {
      console.error("lightAuth status check failed:", error?.message || error);
      return res.status(500).json({ success: false, error: "Internal Server Error" });
    }
  },
];
