import express from "express";
import { protectRoute } from "../middleware/protectRoute.js";
import { adminGuard }   from "../middleware/adminGuard.js";
import { adminLimiter } from "../middleware/rateLimiter.js";
import {
  getAdminStats, getActivityLogs, getSuspiciousActivity,
  getAdminSessions, terminateSession,
  getAdminUsers, updateUserRole, updateUserStatus, deleteUser,
  getReports, resolveReport, getLogBreakdown, getSystemHealth,
} from "../controllers/adminController.js";

const router = express.Router();
router.use(protectRoute, adminGuard, adminLimiter);

router.get("/stats",                     getAdminStats);
router.get("/logs",                      getActivityLogs);
router.get("/suspicious",                getSuspiciousActivity);
router.get("/sessions",                  getAdminSessions);
router.post("/sessions/:id/terminate",   terminateSession);
router.get("/users",                     getAdminUsers);
router.patch("/users/:id/role",          updateUserRole);
router.patch("/users/:id/status",        updateUserStatus);
router.delete("/users/:id",              deleteUser);
router.get("/reports",                   getReports);
router.patch("/reports/:id/resolve",     resolveReport);
router.get("/breakdown",                 getLogBreakdown);
router.get("/health",                    getSystemHealth);

export default router;
