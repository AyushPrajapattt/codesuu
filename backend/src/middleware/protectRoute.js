import { requireAuth } from "@clerk/express";
import clerk from "../lib/clerk.js";
import User from "../models/User.js";
import { upsertStreamUser } from "../lib/stream.js";

export const protectRoute = [
  requireAuth(),
  async (req, res, next) => {
    try {
      const clerkId = req.auth().userId;

      if (!clerkId) {
        return res.status(401).json({ message: "Unauthorized - invalid token" });
      }

      let user = await User.findOne({ clerkId });

      // User not in DB yet — auto-create from Clerk
      if (!user) {
        try {
          const clerkUser = await clerk.users.getUser(clerkId);
          const firstName = clerkUser.firstName || "";
          const lastName  = clerkUser.lastName  || "";
          const email     = clerkUser.emailAddresses?.[0]?.emailAddress;
          const name      =
            [firstName, lastName].filter(Boolean).join(" ") ||
            email?.split("@")[0] ||
            "User";
          const profileImage = clerkUser.imageUrl || "";

          if (!email)
            return res.status(400).json({ message: "No email found for this Clerk user." });

          // Determine role: check if clerkId is in ADMIN_CLERK_IDS env
          const adminIds = (process.env.ADMIN_CLERK_IDS || "")
            .split(",").map(s => s.trim()).filter(Boolean);
          const role = adminIds.includes(clerkId) ? "admin" : "user";

          user = await User.findOneAndUpdate(
            { clerkId },
            { $setOnInsert: { clerkId, name, email, profileImage, role } },
            { upsert: true, new: true }
          );

          try {
            await upsertStreamUser({ id: clerkId, name, image: profileImage });
          } catch (streamErr) {
            console.warn("Stream upsert warning:", streamErr.message);
          }

          console.log(`✅ Auto-created user: ${email} (${clerkId}) role=${role}`);
        } catch (clerkErr) {
          console.error("Failed to fetch user from Clerk:", clerkErr.message);
          return res.status(404).json({
            message: "User not found. Please sign out and sign back in.",
          });
        }
      }

      // Block banned/deactivated users BEFORE updating lastLogin
      if (user.isActive === false) {
        return res.status(403).json({
          message: "Your account has been suspended.",
          reason: user.banReason || "No reason provided by admin.",
        });
      }

      // Update lastLogin timestamp (only if user is not banned)
      await User.findByIdAndUpdate(user._id, { lastLogin: new Date() });

      // Promote to admin if clerkId is listed in env (handles env changes)
      const adminIds = (process.env.ADMIN_CLERK_IDS || "")
        .split(",").map(s => s.trim()).filter(Boolean);
      if (adminIds.includes(clerkId) && user.role !== "admin") {
        user = await User.findByIdAndUpdate(user._id, { role: "admin" }, { new: true });
      }

      req.user = user;

      next();
    } catch (error) {
      console.error("Error in protectRoute middleware:", error);
      res.status(500).json({ message: "Internal Server Error" });
    }
  },
];
