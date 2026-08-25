import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { sessionApi } from "../api/sessions";

export const useCreateSession = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: sessionApi.createSession,
    onSuccess: () => {
      toast.success("Meeting created!");
      qc.invalidateQueries({ queryKey: ["activeSessions"] });
    },
    onError: (e) => {
      const msg = e.response?.data?.message || "Failed to create meeting";
      const code = e.response?.data?.code;
      if (code === "CONTENT_VIOLATION") toast.error("🚫 " + msg, { duration: 6000 });
      else toast.error(msg);
    },
  });
};

export const useActiveSessions = () =>
  useQuery({
    queryKey: ["activeSessions"],
    queryFn: sessionApi.getActiveSessions,
    refetchInterval: 8000,
  });

export const useMyRecentSessions = (enabled = true) =>
  useQuery({
    queryKey: ["myRecentSessions"],
    queryFn: sessionApi.getMyRecentSessions,
    enabled,
  });

export const useSessionById = (id) =>
  useQuery({
    queryKey: ["session", id],
    queryFn: () => sessionApi.getSessionById(id),
    enabled: !!id,
    refetchInterval: 4000,
  });

export const useJoinSession = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, password }) => sessionApi.joinSession(id, password),
    onSuccess: (data, { id }) => {
      if (data.code === "WAITING") {
        toast("⏳ You've been added to the waiting room", { icon: "🔐" });
      }
      // Invalidate both the specific session AND the active sessions list
      qc.invalidateQueries({ queryKey: ["session", id] });
      qc.invalidateQueries({ queryKey: ["activeSessions"] });
    },
    onError: (e) => {
      const code = e.response?.data?.code;
      const msg  = e.response?.data?.message || "Failed to join";
      if (code === "PASSWORD_REQUIRED") toast.error("🔑 This meeting requires a password", { duration: 5000 });
      else if (code === "PASSWORD_WRONG") toast.error("❌ Incorrect password", { duration: 4000 });
      else if (code === "GEO_RESTRICTED") toast.error("🌍 " + msg, { duration: 6000 });
      else toast.error(msg);
    },
  });
};

export const useEndSession = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: sessionApi.endSession,
    onSuccess: (_, id) => {
      toast.success("Session ended");
      // Invalidate both so all participants see the session as completed immediately
      qc.invalidateQueries({ queryKey: ["session", id] });
      qc.invalidateQueries({ queryKey: ["activeSessions"] });
    },
    onError: (e) => toast.error(e.response?.data?.message || "Failed to end session"),
  });
};

export const useLeaveSession = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: sessionApi.leaveSession,
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ["session", id] });
      qc.invalidateQueries({ queryKey: ["activeSessions"] });
    },
    onError: (e) => toast.error(e.response?.data?.message || "Failed to leave session"),
  });
};

export const useRemoveParticipant = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, participantId }) => sessionApi.removeParticipant(sessionId, participantId),
    onSuccess: (_, { sessionId }) => {
      toast.success("Participant removed");
      // Refresh session so the participants list updates in the UI immediately
      qc.invalidateQueries({ queryKey: ["session", sessionId] });
    },
    onError: (e) => toast.error(e.response?.data?.message || "Failed to remove participant"),
  });
};

export const useAdmitFromWaitingRoom = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, targetClerkId, action }) =>
      sessionApi.admitFromWaitingRoom(sessionId, targetClerkId, action),
    onSuccess: (_, { action }) => {
      toast.success(action === "admit" ? "✅ User admitted" : "❌ User denied");
      qc.invalidateQueries({ queryKey: ["session"] });
    },
    onError: (e) => toast.error(e.response?.data?.message || "Action failed"),
  });
};

export const useUpdateHostControls = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, hostControls }) => sessionApi.updateHostControls(sessionId, hostControls),
    onSuccess: (_, { sessionId }) => {
      qc.invalidateQueries({ queryKey: ["session", sessionId] });
    },
  });
};
