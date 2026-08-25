import express from "express";
import { lightAuth }      from "../middleware/lightAuth.js";
import { executeLimiter } from "../middleware/rateLimiter.js";
import { executeCode, getExecuteStatus } from "../controllers/executeController.js";

const router = express.Router();

// GET /api/execute/status — no auth required
// Returns whether ONECOMPILER_API_KEY is configured.
// Used by the frontend to show a setup prompt instead of a confusing error.
router.get("/status", getExecuteStatus);

// POST /api/execute — lightweight auth + user status check.
// This avoids protectRoute side effects (Stream upsert, lastLogin writes)
// while still blocking suspended users from playground execution.
router.post("/", lightAuth, executeLimiter, executeCode);

export default router;
