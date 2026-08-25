import { useEffect, useState, useCallback, useRef } from "react";
import { ClockIcon, UserCheckIcon, UserXIcon, UsersIcon, ShieldIcon, LoaderIcon } from "lucide-react";
import axiosInstance from "../lib/axios";
import toast from "react-hot-toast";

// ── Waiting room for PARTICIPANTS ─────────────────────────────────────────────
export function WaitingRoomLobby({ session, onAdmitted, onDenied }) {
  const [position, setPosition] = useState(null);
  const [status, setStatus]     = useState("waiting"); // waiting | admitted | denied
  const [elapsed, setElapsed]   = useState(0);

  // Use refs for callbacks to avoid re-starting the poll interval on every render
  const onAdmittedRef = useRef(onAdmitted);
  const onDeniedRef   = useRef(onDenied);
  useEffect(() => { onAdmittedRef.current = onAdmitted; }, [onAdmitted]);
  useEffect(() => { onDeniedRef.current   = onDenied;   }, [onDenied]);

  // Poll the session for status change
  useEffect(() => {
    const poll = setInterval(async () => {
      try {
        const { data } = await axiosInstance.get(`/sessions/${session._id}`);
        const s = data.session;
        const me = s.waitingRoom?.find(w => w.clerkId === session._currentUserClerkId);
        if (!me) return;
        if (me.status === "admitted") { setStatus("admitted"); clearInterval(poll); onAdmittedRef.current?.(); }
        if (me.status === "denied")   { setStatus("denied");   clearInterval(poll); onDeniedRef.current?.(); }
        const waiting = s.waitingRoom?.filter(w => w.status === "waiting") || [];
        setPosition(waiting.findIndex(w => w.clerkId === session._currentUserClerkId) + 1);
      } catch (error) {
        console.debug("[WaitingRoom] Poll retry:", error?.message || error);
      }
    }, 3000);

    const timer = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => { clearInterval(poll); clearInterval(timer); };
  }, [session._id, session._currentUserClerkId]);

  const fmt = (s) => `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;

  return (
    <div className="min-h-screen bg-base-300 flex items-center justify-center p-6">
      <div className="card bg-base-100 shadow-2xl max-w-md w-full p-8 text-center">
        {status === "waiting" && (
          <>
            <div className="relative w-24 h-24 mx-auto mb-6">
              <div className="absolute inset-0 rounded-full bg-warning/20 animate-ping" />
              <div className="relative w-24 h-24 rounded-full bg-warning/10 border-2 border-warning flex items-center justify-center">
                <ClockIcon className="size-10 text-warning" />
              </div>
            </div>
            <h2 className="text-2xl font-black mb-2">Waiting Room</h2>
            <p className="text-base-content/60 mb-6">The host will let you in soon.</p>
            <div className="stats stats-horizontal bg-base-200 rounded-xl mb-6">
              <div className="stat py-3">
                <div className="stat-title text-xs">Position</div>
                <div className="stat-value text-warning text-2xl">{position ?? "—"}</div>
              </div>
              <div className="stat py-3">
                <div className="stat-title text-xs">Waiting</div>
                <div className="stat-value text-base-content/60 text-2xl">{fmt(elapsed)}</div>
              </div>
            </div>
            <div className="flex items-center justify-center gap-2 text-sm text-base-content/50">
              <LoaderIcon className="size-4 animate-spin" />
              Checking for admission...
            </div>
          </>
        )}

        {status === "denied" && (
          <>
            <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-error/10 border-2 border-error flex items-center justify-center">
              <UserXIcon className="size-10 text-error" />
            </div>
            <h2 className="text-2xl font-black mb-2">Entry Denied</h2>
            <p className="text-base-content/60 mb-6">The host did not admit you to this meeting.</p>
            <button className="btn btn-outline w-full" onClick={() => window.history.back()}>Go Back</button>
          </>
        )}
      </div>
    </div>
  );
}

// ── Waiting room panel for HOSTS ──────────────────────────────────────────────
export function WaitingRoomHost({ session, onUpdate }) {
  const [processing, setProcessing] = useState(null);
  const waiting = (session.waitingRoom || []).filter(w => w.status === "waiting");

  const handleAction = async (clerkId, action) => {
    setProcessing(clerkId + action);
    try {
      await axiosInstance.post(`/sessions/${session._id}/waiting-room/${clerkId}`, { action });
      toast.success(action === "admit" ? "✅ User admitted" : "❌ User denied");
      onUpdate?.();
    } catch (e) {
      toast.error(e.response?.data?.message || "Action failed");
    } finally {
      setProcessing(null);
    }
  };

  if (waiting.length === 0) {
    return (
      <div className="text-center py-6 text-sm text-base-content/40">
        <UsersIcon className="size-8 mx-auto mb-2 opacity-30" />
        No one in the waiting room
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm font-semibold text-warning mb-3">
        <ShieldIcon className="size-4" />
        Waiting Room ({waiting.length})
      </div>
      {waiting.map((w) => (
        <div key={w.clerkId} className="flex items-center justify-between bg-base-200 rounded-lg p-3">
          <div className="flex items-center gap-2">
            {w.image ? (
              <img src={w.image} className="size-8 rounded-full" />
            ) : (
              <div className="size-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold">
                {w.name?.[0] || "?"}
              </div>
            )}
            <div>
              <p className="font-medium text-sm">{w.name || "Unknown"}</p>
              <p className="text-xs text-base-content/40">{new Date(w.joinedAt).toLocaleTimeString()}</p>
            </div>
          </div>
          <div className="flex gap-1">
            <button
              onClick={() => handleAction(w.clerkId, "admit")}
              disabled={!!processing}
              className="btn btn-success btn-xs gap-1"
            >
              {processing === w.clerkId + "admit" ? <LoaderIcon className="size-3 animate-spin" /> : <UserCheckIcon className="size-3" />}
              Admit
            </button>
            <button
              onClick={() => handleAction(w.clerkId, "deny")}
              disabled={!!processing}
              className="btn btn-error btn-xs gap-1"
            >
              {processing === w.clerkId + "deny" ? <LoaderIcon className="size-3 animate-spin" /> : <UserXIcon className="size-3" />}
              Deny
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
