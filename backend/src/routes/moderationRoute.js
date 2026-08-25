import express from "express";
import { protectRoute } from "../middleware/protectRoute.js";
import { adminGuard }   from "../middleware/adminGuard.js";
import {
  submitModerationReport, getModerationReports, resolveModerationReport,
  getModerationStats, analyzeVideoFrame, analyzeAudio, analyzeText,
  requestBan, executeBan, dismissBan, getPendingBans,
} from "../controllers/moderationController.js";

const router = express.Router();

// Authenticated users
router.post("/report",               protectRoute, submitModerationReport);
router.post("/analyze-video-frame",  protectRoute, analyzeVideoFrame);
router.post("/analyze-audio",        protectRoute, analyzeAudio);
router.post("/analyze-text",         protectRoute, analyzeText);
router.post("/request-ban",          protectRoute, requestBan);

// Admin-only
router.get("/reports",               protectRoute, adminGuard, getModerationReports);
router.get("/stats",                 protectRoute, adminGuard, getModerationStats);
router.patch("/reports/:id",         protectRoute, adminGuard, resolveModerationReport);
router.get("/bans/pending",          protectRoute, adminGuard, getPendingBans);
router.post("/bans/:reportId/execute", protectRoute, adminGuard, executeBan);
router.post("/bans/:reportId/dismiss", protectRoute, adminGuard, dismissBan);

export default router;
