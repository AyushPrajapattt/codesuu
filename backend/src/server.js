import express    from "express";
import path       from "path";
import cors       from "cors";
import { createServer } from "http";
import { Server as SocketIO } from "socket.io";
import { clerkMiddleware } from "@clerk/express";
import clerk from "./lib/clerk.js";

import { ENV }           from "./lib/env.js";
import { connectDB }     from "./lib/db.js";
import { globalLimiter } from "./middleware/rateLimiter.js";
import { geoRestriction } from "./middleware/geoRestriction.js";

import chatRoutes        from "./routes/chatRoutes.js";
import sessionRoutes    from "./routes/sessionRoute.js";
import executeRoute     from "./routes/executeRoute.js";
import adminRoutes      from "./routes/adminRoute.js";
import authRoutes       from "./routes/authRoute.js";
import moderationRoutes from "./routes/moderationRoute.js";

const app        = express();
const __dirname  = path.resolve();

// Per-room state: Map<sessionId, { files, activeFileId, updatedAt }>
const roomState = new Map();
let io = null;
let roomCleanupTimer = null;

// ── CORS ──────────────────────────────────────────────────────────────────────
// Supports comma-separated origins (e.g. production + preview Vercel URLs)
function buildCorsOrigin() {
  const raw = ENV.CLIENT_URL || "http://localhost:5173";
  const origins = raw.split(",").map(s => s.trim()).filter(Boolean);
  return (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);
    // Allow exact matches
    if (origins.includes(origin)) return callback(null, true);
    // Allow any Vercel preview URL (*.vercel.app)
    if (origin.endsWith(".vercel.app")) return callback(null, true);
    callback(new Error(`CORS: origin '${origin}' not allowed`));
  };
}

const corsOptions = { origin: buildCorsOrigin(), credentials: true };

// ── Core middleware ───────────────────────────────────────────────────────────
app.set("trust proxy", 1);

// Keep rawBody only for Clerk webhook signature verification without
// consuming the request stream before express parses JSON bodies.
app.use(express.json({
  limit: "2mb",
  verify: (req, _res, buf) => {
    if (req.originalUrl === "/api/auth/webhook/clerk") {
      req.rawBody = buf.toString("utf8");
    }
  },
}));
app.use(cors(corsOptions));
app.use(clerkMiddleware());

// ── Lazy DB connection ────────────────────────────────────────────────────────
// On Vercel serverless each cold-start runs this middleware which calls
// connectDB(). connectDB uses cached mongoose connections so it's a no-op
// after the first successful connect.
app.use(async (_req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("DB unavailable:", err.message);
    res.status(503).json({ error: "Database unavailable. Please try again shortly." });
  }
});

// ── Security middleware ───────────────────────────────────────────────────────
app.use(globalLimiter);
app.use(geoRestriction);

// ── REST routes ───────────────────────────────────────────────────────────────
app.use("/api/chat",       chatRoutes);
app.use("/api/sessions",   sessionRoutes);
app.use("/api/execute",    executeRoute);
app.use("/api/admin",      adminRoutes);
app.use("/api/auth",       authRoutes);
app.use("/api/moderation", moderationRoutes);

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/health", (_, res) => res.json({ ok: true, ts: Date.now(), env: ENV.NODE_ENV }));

// ── Socket.io ─────────────────────────────────────────────────────────────────
// NOTE:
// 1) In local/persistent servers we attach Socket.IO at startup.
// 2) In Vercel/serverless we attach lazily through /api/collab/socket-init so
//    Socket.IO binds to the actual request server instance.
// 3) roomState is in-memory and not shared across instances.
function initSocketIOServer(server) {
  if (!server) return null;
  if (io) return io;

  io = new SocketIO(server, {
    path: "/api/collab/socket.io",
    cors: corsOptions,
    // Prefer polling on Vercel; allow websocket+polling elsewhere.
    transports: ENV.VERCEL === "1" ? ["polling"] : ["websocket", "polling"],
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Authentication error: missing token"));

      const payload = await clerk.verifyToken(token, {
        secretKey: process.env.CLERK_SECRET_KEY || ENV.CLERK_SECRET_KEY,
      });

      if (!payload || !payload.sub) return next(new Error("Authentication error: invalid token"));

      socket.user = { clerkId: payload.sub };
      next();
    } catch (err) {
      console.error("Socket Auth Error:", err.message);
      next(new Error("Authentication error"));
    }
  });

  io.on("connection", (socket) => {
    let currentRoom = null;

    socket.on("collab:join", ({ sessionId, userName }) => {
      if (!sessionId) return;
      currentRoom = sessionId;
      socket.join(sessionId);
      const state = roomState.get(sessionId);
      if (state?.files?.length) {
        socket.emit("collab:snapshot", { files: state.files, activeFileId: state.activeFileId });
      }
      socket.to(sessionId).emit("collab:peer_joined", { userName });
    });

    socket.on("collab:code", ({ sessionId, fileId, code, language, senderName }) => {
      if (!sessionId) return;
      const state = roomState.get(sessionId) || { files: [], activeFileId: null, updatedAt: Date.now() };
      const idx = state.files.findIndex((f) => f.id === fileId);
      if (idx >= 0) {
        state.files[idx] = { ...state.files[idx], code, language };
      } else if (fileId) {
        state.files.push({ id: fileId, name: `file_${fileId.slice(-4)}`, language, code });
      }
      state.updatedAt = Date.now();
      roomState.set(sessionId, state);
      socket.to(sessionId).emit("collab:code", { fileId, code, language, senderName });
    });

    socket.on("collab:file_create", ({ sessionId, file }) => {
      if (!sessionId || !file) return;
      const state = roomState.get(sessionId) || { files: [], activeFileId: null, updatedAt: Date.now() };
      if (!state.files.find((f) => f.id === file.id)) state.files.push(file);
      state.updatedAt = Date.now();
      roomState.set(sessionId, state);
      socket.to(sessionId).emit("collab:file_create", { file });
    });

    socket.on("collab:file_rename", ({ sessionId, fileId, newName, newLanguage }) => {
      if (!sessionId || !fileId) return;
      const state = roomState.get(sessionId);
      if (state) {
        const idx = state.files.findIndex((f) => f.id === fileId);
        if (idx >= 0) state.files[idx] = { ...state.files[idx], name: newName, language: newLanguage || state.files[idx].language };
        state.updatedAt = Date.now();
        roomState.set(sessionId, state);
      }
      socket.to(sessionId).emit("collab:file_rename", { fileId, newName, newLanguage });
    });

    socket.on("collab:file_delete", ({ sessionId, fileId }) => {
      if (!sessionId || !fileId) return;
      const state = roomState.get(sessionId);
      if (state) {
        state.files = state.files.filter((f) => f.id !== fileId);
        if (state.activeFileId === fileId) state.activeFileId = state.files[0]?.id || null;
        state.updatedAt = Date.now();
        roomState.set(sessionId, state);
      }
      socket.to(sessionId).emit("collab:file_delete", { fileId });
    });

    socket.on("collab:file_switch", ({ sessionId, fileId }) => {
      if (!sessionId || !fileId) return;
      const state = roomState.get(sessionId);
      if (state) {
        state.activeFileId = fileId;
        state.updatedAt = Date.now();
        roomState.set(sessionId, state);
      }
      socket.to(sessionId).emit("collab:file_switch", { fileId });
    });

    socket.on("collab:host_controls", ({ sessionId, hostControls, senderName }) => {
      if (!sessionId || !hostControls) return;
      socket.to(sessionId).emit("collab:host_controls", { hostControls, senderName });
    });

    socket.on("collab:cursor", ({ sessionId, line, col, userName }) => {
      socket.to(sessionId).emit("collab:cursor", { line, col, userName });
    });

    socket.on("collab:leave", ({ sessionId, userName }) => {
      if (sessionId) {
        socket.to(sessionId).emit("collab:peer_left", { userName });
        socket.leave(sessionId);
      }
    });

    socket.on("disconnect", () => {
      if (currentRoom) socket.to(currentRoom).emit("collab:peer_left", { userName: "A participant" });
    });
  });

  if (!roomCleanupTimer) {
    roomCleanupTimer = setInterval(() => {
      const cutoff = Date.now() - 30 * 60 * 1000;
      for (const [id, state] of roomState) {
        if (state.updatedAt < cutoff) roomState.delete(id);
      }
    }, 30 * 60 * 1000);
    roomCleanupTimer.unref?.();
  }

  console.log("✅ Socket.io initialized");
  return io;
}

app.get("/api/collab/socket-init", (req, res) => {
  const server = req.socket?.server;
  const socketServer = initSocketIOServer(server);
  if (!socketServer) {
    return res.status(500).json({ ok: false, error: "Socket server unavailable" });
  }
  return res.json({
    ok: true,
    transports: ENV.VERCEL === "1" ? ["polling"] : ["websocket", "polling"],
  });
});

// ── Production static serving (only for non-Vercel monorepo deploys) ─────────
if (ENV.NODE_ENV === "production" && !ENV.VERCEL) {
  app.use(express.static(path.join(__dirname, "../frontend/dist")));
  app.get("/{*any}", (_, res) =>
    res.sendFile(path.join(__dirname, "../frontend/dist/index.html"))
  );
}

// ── Local / traditional server start (skipped on Vercel) ─────────────────────
if (!ENV.VERCEL) {
  const httpServer = createServer(app);
  initSocketIOServer(httpServer);

  const startServer = async () => {
    try {
      await connectDB();
      httpServer.listen(ENV.PORT, () =>
        console.log(`✅ Server running on port ${ENV.PORT} (HTTP + Socket.io)`)
      );
    } catch (err) {
      console.error("💥 Error starting server:", err);
      process.exit(1);
    }
  };
  startServer();
}

// ── Vercel export ─────────────────────────────────────────────────────────────
// @vercel/node picks up this default export and wraps it in an HTTP server.
// The lazy DB middleware above ensures connectDB() is called on each cold-start.
export default app;
