import axiosInstance from "../lib/axios";

export const sessionApi = {
  // ── Core CRUD ──────────────────────────────────────────────────────────
  createSession: async (data) => {
    const res = await axiosInstance.post("/sessions", data);
    return res.data;
  },
  getActiveSessions: async () => {
    const res = await axiosInstance.get("/sessions/active");
    return res.data;
  },
  getMyRecentSessions: async () => {
    const res = await axiosInstance.get("/sessions/my-recent");
    return res.data;
  },
  getSessionById: async (id) => {
    const res = await axiosInstance.get(`/sessions/${id}`);
    return res.data;
  },
  searchSessions: async (q, code) => {
    const params = new URLSearchParams();
    if (q)    params.set("q", q);
    if (code) params.set("code", code.toUpperCase());
    const res = await axiosInstance.get(`/sessions/search?${params}`);
    return res.data;
  },

  // ── Join (with optional password) ─────────────────────────────────────
  joinSession: async (id, password) => {
    const res = await axiosInstance.post(`/sessions/${id}/join`, { password });
    return res.data;
  },
  endSession: async (id) => {
    const res = await axiosInstance.post(`/sessions/${id}/end`);
    return res.data;
  },
  leaveSession: async (id) => {
    const res = await axiosInstance.post(`/sessions/${id}/leave`);
    return res.data;
  },
  removeParticipant: async (sessionId, participantId) => {
    const res = await axiosInstance.delete(`/sessions/${sessionId}/participants/${participantId}`);
    return res.data;
  },

  // ── Waiting room ───────────────────────────────────────────────────────
  admitFromWaitingRoom: async (sessionId, targetClerkId, action) => {
    const res = await axiosInstance.post(`/sessions/${sessionId}/waiting-room/${targetClerkId}`, { action });
    return res.data;
  },
  updateHostControls: async (sessionId, hostControls) => {
    const res = await axiosInstance.patch(`/sessions/${sessionId}/host-controls`, { hostControls });
    return res.data;
  },

  // ── Report ─────────────────────────────────────────────────────────────
  reportSession: async (id, { reason, details }) => {
    const res = await axiosInstance.post(`/sessions/${id}/report`, { reason, details });
    return res.data;
  },

  // ── Stream token ───────────────────────────────────────────────────────
  getStreamToken: async () => {
    const res = await axiosInstance.get("/chat/token");
    return res.data;
  },

  // ── AI Moderation ─────────────────────────────────────────────────────
  // Proxy text analysis through backend so Anthropic API key stays server-side
  analyzeText: async (text, context = "chat_message") => {
    const res = await axiosInstance.post("/moderation/analyze-text", { text, context });
    return res.data;
  },
  submitModerationReport: async (data) => {
    const res = await axiosInstance.post("/moderation/report", data);
    return res.data;
  },
  getModerationReports: async (params = {}) => {
    const res = await axiosInstance.get("/moderation/reports", { params });
    return res.data;
  },
  getModerationStats: async () => {
    const res = await axiosInstance.get("/moderation/stats");
    return res.data;
  },
  resolveModerationReport: async (id, data) => {
    const res = await axiosInstance.patch(`/moderation/reports/${id}`, data);
    return res.data;
  },

  // ── Auth / CAPTCHA / OTP ───────────────────────────────────────────────
  getCaptcha: async () => {
    const res = await axiosInstance.get("/auth/captcha");
    return res.data;
  },
  verifyCaptcha: async (token, answer) => {
    const res = await axiosInstance.post("/auth/captcha/verify", { token, answer });
    return res.data;
  },
  sendOtp: async (email) => {
    const res = await axiosInstance.post("/auth/otp/send", { email });
    return res.data;
  },
  verifyOtp: async (email, otp) => {
    const res = await axiosInstance.post("/auth/otp/verify", { email, otp });
    return res.data;
  },
};

// ── Ban management (admin) ─────────────────────────────────────────────────
export const banApi = {
  getPendingBans: async () => {
    const res = await axiosInstance.get("/moderation/bans/pending");
    return res.data;
  },
  executeBan: async (reportId) => {
    const res = await axiosInstance.post(`/moderation/bans/${reportId}/execute`);
    return res.data;
  },
  dismissBan: async (reportId, note) => {
    const res = await axiosInstance.post(`/moderation/bans/${reportId}/dismiss`, { note });
    return res.data;
  },
};
