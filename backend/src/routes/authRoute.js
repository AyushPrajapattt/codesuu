import express from "express";
import { captchaLimiter, otpLimiter } from "../middleware/rateLimiter.js";
import {
  getCaptcha, verifyCaptchaRoute,
  sendOtp, verifyOtpRoute, getMe, handleClerkWebhook,
} from "../controllers/authController.js";
import { protectRoute } from "../middleware/protectRoute.js";

const router = express.Router();

// ── Public auth endpoints ─────────────────────────────────────────────────────
router.get("/captcha",         captchaLimiter, getCaptcha);
router.post("/captcha/verify", captchaLimiter, verifyCaptchaRoute);
router.post("/otp/send",       protectRoute, otpLimiter, sendOtp);
router.post("/otp/verify",     protectRoute, otpLimiter, verifyOtpRoute);

// ── Authenticated user profile (includes role) ────────────────────────────────
router.get("/me", protectRoute, getMe);

// ── Clerk webhook (no auth required) ──────────────────────────────────────────
router.post("/webhook/clerk", handleClerkWebhook);

export default router;
