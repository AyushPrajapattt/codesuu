// ── Real-time code collaboration via Socket.io ────────────────────────────────
//
// Multi-file edition: supports per-file code updates, file creation/rename/delete,
// file switching, and full workspace snapshots for late joiners.
//
// Socket.io is used instead of Stream Chat custom events because Stream requires
// the "send-custom-events" capability enabled in the dashboard (OFF by default).

import { useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";
import { useAuth } from "@clerk/clerk-react";

// Derive the Socket.IO server origin from VITE_API_URL.
// Dev:        VITE_API_URL = /api           → origin = "" (same origin, Vite proxy handles it)
// Production: VITE_API_URL = https://api.example.com/api → origin = "https://api.example.com"
function getSocketOrigin() {
  const rawApiUrl = import.meta.env.VITE_API_URL || "/api";
  const apiUrl =
    rawApiUrl.startsWith("/") || /^https?:\/\//i.test(rawApiUrl)
      ? rawApiUrl
      : `https://${rawApiUrl}`;
  if (apiUrl.startsWith("/")) return ""; // relative = same origin (dev proxy)
  try {
    const { origin } = new URL(apiUrl);
    return origin;
  } catch {
    return "";
  }
}

async function ensureSocketServerReady(socketOrigin) {
  const initUrl = `${socketOrigin || ""}/api/collab/socket-init`;
  try {
    const res = await fetch(initUrl, { credentials: "include" });
    if (!res.ok) {
      console.warn("[useCodeCollab] Socket init endpoint responded with", res.status);
    }
  } catch (error) {
    console.warn("[useCodeCollab] Socket init request failed:", error?.message || error);
  }
}

/**
 * @param {string}   opts.sessionId
 * @param {string}   opts.userName
 * @param {function} opts.onCodeUpdate(fileId, code, language, senderName)
 * @param {function} opts.onSnapshot(files, activeFileId)
 * @param {function} opts.onFileCreate(file)
 * @param {function} opts.onFileRename(fileId, newName, newLanguage)
 * @param {function} opts.onFileDelete(fileId)
 * @param {function} opts.onFileSwitch(fileId)
 * @param {function} opts.onPeerJoined(userName)
 * @param {function} opts.onPeerLeft(userName)
 * @param {function} opts.onHostControlsUpdate(hostControls, senderName)
 */
export function useCodeCollab({
  sessionId, userName,
  onCodeUpdate, onSnapshot,
  onFileCreate, onFileRename, onFileDelete, onFileSwitch,
  onPeerJoined, onPeerLeft, onHostControlsUpdate,
}) {
  const { getToken } = useAuth();
  const socketRef    = useRef(null);
  const debounceMap  = useRef({});
  const lastSentMap  = useRef({});
  const connectedRef = useRef(false);

  useEffect(() => {
    if (!sessionId) return;

    const socketOrigin = getSocketOrigin();
    let disposed = false;
    let socket = null;

    const setupSocket = async () => {
      const token = await getToken();
      if (!token) return;

      await ensureSocketServerReady(socketOrigin);
      if (disposed) return;

      socket = io(socketOrigin, {
        path: "/api/collab/socket.io",
        auth: { token },
        withCredentials: true,
        // Polling is always available on serverless; websocket is used when supported.
        transports: ["polling", "websocket"],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
      });

      socketRef.current = socket;

      socket.on("connect", () => {
        connectedRef.current = true;
        socket.emit("collab:join", { sessionId, userName });
      });

      socket.on("disconnect", () => { connectedRef.current = false; });

      socket.on("collab:snapshot", ({ files, activeFileId }) => {
        onSnapshot?.(files, activeFileId);
      });

      socket.on("collab:code", ({ fileId, code, language, senderName }) => {
        onCodeUpdate?.(fileId, code, language, senderName);
      });

      socket.on("collab:file_create", ({ file })                        => { onFileCreate?.(file); });
      socket.on("collab:file_rename", ({ fileId, newName, newLanguage }) => { onFileRename?.(fileId, newName, newLanguage); });
      socket.on("collab:file_delete", ({ fileId })                      => { onFileDelete?.(fileId); });
      socket.on("collab:file_switch", ({ fileId })                      => { onFileSwitch?.(fileId); });
      socket.on("collab:host_controls", ({ hostControls, senderName })  => { onHostControlsUpdate?.(hostControls, senderName); });

      socket.on("collab:peer_joined", ({ userName: n }) => { onPeerJoined?.(n); });
      socket.on("collab:peer_left", ({ userName: n }) => { onPeerLeft?.(n); });
    };

    setupSocket();

    return () => {
      disposed = true;
      socket?.emit("collab:leave", { sessionId, userName });
      socket?.disconnect();
      socketRef.current    = null;
      connectedRef.current = false;
      Object.values(debounceMap.current).forEach(clearTimeout);
      debounceMap.current = {};
      lastSentMap.current = {};
    };
  }, [sessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  const broadcastCode = useCallback((fileId, code, language) => {
    if (!socketRef.current || !connectedRef.current || !fileId) return;
    if (code === lastSentMap.current[fileId]) return;
    clearTimeout(debounceMap.current[fileId]);
    debounceMap.current[fileId] = setTimeout(() => {
      lastSentMap.current[fileId] = code;
      socketRef.current?.emit("collab:code", { sessionId, fileId, code, language, senderName: userName });
    }, 200);
  }, [sessionId, userName]);

  const broadcastFileCreate = useCallback((file) => {
    socketRef.current?.emit("collab:file_create", { sessionId, file });
  }, [sessionId]);

  const broadcastFileRename = useCallback((fileId, newName, newLanguage) => {
    socketRef.current?.emit("collab:file_rename", { sessionId, fileId, newName, newLanguage });
  }, [sessionId]);

  const broadcastFileDelete = useCallback((fileId) => {
    socketRef.current?.emit("collab:file_delete", { sessionId, fileId });
  }, [sessionId]);

  const broadcastFileSwitch = useCallback((fileId) => {
    socketRef.current?.emit("collab:file_switch", { sessionId, fileId });
  }, [sessionId]);

  const broadcastHostControls = useCallback((hostControls) => {
    socketRef.current?.emit("collab:host_controls", { sessionId, hostControls, senderName: userName });
  }, [sessionId, userName]);

  return {
    broadcastCode,
    broadcastFileCreate,
    broadcastFileRename,
    broadcastFileDelete,
    broadcastFileSwitch,
    broadcastHostControls,
  };
}

export default useCodeCollab;
