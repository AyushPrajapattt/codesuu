import express from "express";
import { protectRoute } from "../middleware/protectRoute.js";
import { sessionLimiter, joinLimiter } from "../middleware/rateLimiter.js";
import {
  createSession, endSession, getActiveSessions,
  getMyRecentSessions, getSessionById, joinSession,
  removeParticipant, leaveSession, searchSessions, reportSession,
  admitFromWaitingRoom, updateHostControls,
} from "../controllers/sessionController.js";

const router = express.Router();

router.post("/",              protectRoute, sessionLimiter, createSession);
router.get("/active",         protectRoute, getActiveSessions);
router.get("/search",         protectRoute, searchSessions);
router.get("/my-recent",      protectRoute, getMyRecentSessions);
router.get("/:id",            protectRoute, getSessionById);
router.post("/:id/join",      protectRoute, joinLimiter, joinSession);
router.post("/:id/leave",     protectRoute, leaveSession);
router.post("/:id/end",       protectRoute, endSession);
router.post("/:id/report",    protectRoute, reportSession);
router.post("/:id/waiting-room/:targetClerkId", protectRoute, admitFromWaitingRoom);
router.patch("/:id/host-controls", protectRoute, updateHostControls);
router.delete("/:id/participants/:participantId", protectRoute, removeParticipant);

export default router;
