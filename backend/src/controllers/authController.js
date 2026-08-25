import crypto from "crypto";
import { Webhook } from "svix";
import { storeCaptcha, verifyCaptcha } from "../models/CaptchaStore.js";
import { generateOtp, verifyOtp } from "../models/OtpStore.js";
import { logActivity, detectSuspiciousBehavior } from "../middleware/activityLogger.js";
import User from "../models/User.js";
import { ENV } from "../lib/env.js";

// ── Math CAPTCHA generator ────────────────────────────────────────────────────
const CAPTCHA_TYPES = [
  // Simple arithmetic
  () => { const a = Math.floor(Math.random()*9)+1, b = Math.floor(Math.random()*9)+1; return { question: `What is ${a} + ${b}?`, answer: String(a+b) }; },
  () => { const a = Math.floor(Math.random()*5)+5, b = Math.floor(Math.random()*5)+1; return { question: `What is ${a} - ${b}?`, answer: String(a-b) }; },
  () => { const a = Math.floor(Math.random()*9)+1, b = Math.floor(Math.random()*9)+1; return { question: `What is ${a} × ${b}?`, answer: String(a*b) }; },
  // Word-based
  () => { const nums = { "two":2,"three":3,"four":4,"five":5,"six":6,"seven":7,"eight":8,"nine":9 }; const keys = Object.keys(nums); const k = keys[Math.floor(Math.random()*keys.length)]; const b = Math.floor(Math.random()*5)+1; return { question: `What is ${k} + ${b}?`, answer: String(nums[k]+b) }; },
  // Logic
  () => { const n = Math.floor(Math.random()*9)+2; return { question: `What is the square of ${n}?`, answer: String(n*n) }; },
];

export async function getCaptcha(req, res) {
  try {
    const type = CAPTCHA_TYPES[Math.floor(Math.random() * CAPTCHA_TYPES.length)];
    const { question, answer } = type();
    const token = crypto.randomBytes(24).toString("hex");
    storeCaptcha(token, answer);
    res.json({ token, question });
  } catch (err) {
    res.status(500).json({ error: "Failed to generate CAPTCHA" });
  }
}

export async function verifyCaptchaRoute(req, res) {
  try {
    const { token, answer } = req.body || {};
    const ip = req.ip || req.headers["x-forwarded-for"]?.split(",")[0] || "unknown";

    if (!token || !answer) return res.status(400).json({ ok: false, reason: "token and answer required" });

    const result = verifyCaptcha(token, answer);

    const { suspicious, note } = detectSuspiciousBehavior(ip, result.ok ? "captcha_pass" : "captcha_fail");

    if (!result.ok) {
      await logActivity({
        req, action: "captcha_fail", severity: suspicious ? "warn" : "info",
        metadata: { note: result.reason, suspicious, suspicionNote: note },
        riskScore: suspicious ? 30 : 5,
      });
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, reason: "Verification error" });
  }
}

// ── OTP (email verification) ──────────────────────────────────────────────────
export async function sendOtp(req, res) {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ ok: false, reason: "email required" });

    const otp = generateOtp(email);

    // In production: send via SendGrid / Resend / nodemailer
    // For dev: log to console (Clerk handles real email verification anyway)
    console.log(`[OTP] ${email} → ${otp}`);

    await logActivity({
      req,
      userId: req.user?._id, clerkId: req.user?.clerkId,
      action: "otp_send", severity: "info",
      metadata: { email: email.replace(/(.{2}).+(@.+)/, "$1***$2") },
    });

    // In dev mode return OTP; in production never return it
    const devMode = process.env.NODE_ENV !== "production";
    res.json({
      ok: true,
      message: "OTP sent to your email.",
      ...(devMode && { devOtp: otp }), // remove in production
    });
  } catch (err) {
    res.status(500).json({ ok: false, reason: "Failed to send OTP" });
  }
}

export async function verifyOtpRoute(req, res) {
  try {
    const { email, otp } = req.body;
    const ip = req.ip || "unknown";

    if (!email || !otp) return res.status(400).json({ ok: false, reason: "email and otp required" });

    const result = verifyOtp(email, otp);
    const { suspicious, note } = detectSuspiciousBehavior(ip, result.ok ? "otp_verify" : "otp_fail");

    if (!result.ok) {
      await logActivity({
        req, userId: req.user?._id, clerkId: req.user?.clerkId,
        action: "otp_fail", severity: suspicious ? "critical" : "warn",
        metadata: { email: email.replace(/(.{2}).+(@.+)/, "$1***$2"), suspicious, note: result.reason },
        riskScore: suspicious ? 50 : 15,
      });
    } else {
      await logActivity({
        req, userId: req.user?._id, clerkId: req.user?.clerkId,
        action: "otp_verify", severity: "info",
      });
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, reason: "Verification error" });
  }
}

// ── Get current authenticated user (with role) ────────────────────────────────
export async function getMe(req, res) {
  try {
    const user = req.user;
    res.json({
      _id:          user._id,
      clerkId:      user.clerkId,
      name:         user.name,
      email:        user.email,
      profileImage: user.profileImage,
      role:         user.role || "user",
      isActive:     user.isActive,
      lastLogin:    user.lastLogin,
      createdAt:    user.createdAt,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch user profile" });
  }
}

// ── Clerk Webhook Handler ─────────────────────────────────────────────────────
// Syncs Clerk user events to MongoDB (user.created, user.updated, user.deleted)
export async function handleClerkWebhook(req, res) {
  try {
    // Get the webhook secret
    const webhookSecret = ENV.CLERK_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.error("CLERK_WEBHOOK_SECRET is not configured");
      return res.status(500).json({ error: "Webhook secret not configured" });
    }

    // Verify the webhook signature using raw body
    const wh = new Webhook(webhookSecret);
    let payload;
    
    try {
      payload = await wh.verify(req.rawBody, req.headers);
    } catch (verifyErr) {
      console.error("[Webhook Verification Error]", verifyErr.message);
      return res.status(400).json({ error: "Invalid webhook signature" });
    }

    const event = payload;
    const eventType = event.type;

    console.log(`[Clerk Webhook] Event: ${eventType}`);

    // Handle user creation
    if (eventType === "user.created") {
      const clerkUser = event.data;
      const email = clerkUser.email_addresses[0]?.email_address;
      
      if (!email) {
        return res.status(400).json({ error: "No email found in user data" });
      }

      // Check if user already exists
      let user = await User.findOne({ clerkId: clerkUser.id });
      if (!user) {
        user = new User({
          clerkId: clerkUser.id,
          name: `${clerkUser.first_name || ""} ${clerkUser.last_name || ""}`.trim() || "User",
          email: email,
          profileImage: clerkUser.image_url || "",
          isActive: true,
        });
        await user.save();
        console.log(`[Clerk Sync] User created: ${clerkUser.id} (${email})`);
      }
    }

    // Handle user update
    if (eventType === "user.updated") {
      const clerkUser = event.data;
      const email = clerkUser.email_addresses[0]?.email_address;

      const updateData = {
        name: `${clerkUser.first_name || ""} ${clerkUser.last_name || ""}`.trim() || "User",
        profileImage: clerkUser.image_url || "",
      };

      if (email) {
        updateData.email = email;
      }

      const user = await User.findOneAndUpdate(
        { clerkId: clerkUser.id },
        updateData,
        { new: true }
      );
      
      if (user) {
        console.log(`[Clerk Sync] User updated: ${clerkUser.id} (${email})`);
      }
    }

    // Handle user deletion
    if (eventType === "user.deleted") {
      const clerkUserId = event.data.id;

      // Delete all related data
      const user = await User.findOne({ clerkId: clerkUserId });
      
      if (user) {
        // Delete sessions associated with this user
        const { default: Session } = await import("../models/Session.js");
        await Session.deleteMany({ userId: user._id });

        // Delete activity logs
        const { default: ActivityLog } = await import("../models/ActivityLog.js");
        await ActivityLog.deleteMany({ userId: user._id });

        // Delete moderation reports
        const { default: ModerationReport } = await import("../models/ModerationReport.js");
        await ModerationReport.deleteMany({ userId: user._id });

        // Finally delete the user
        await User.deleteOne({ clerkId: clerkUserId });

        console.log(`[Clerk Sync] User deleted: ${clerkUserId} (${user.email})`);
      }
    }

    res.status(200).json({ message: "Webhook processed successfully" });
  } catch (err) {
    console.error("[Clerk Webhook Error]", err.message);
    res.status(500).json({ error: "Failed to process webhook" });
  }
}
