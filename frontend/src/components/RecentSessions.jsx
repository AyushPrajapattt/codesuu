import { useEffect, useState } from "react";
import {
  Code2Icon,
  ClockIcon,
  UsersIcon,
  TrophyIcon,
  ArrowRightIcon,
  CalendarDaysIcon,
  CrownIcon,
  XIcon,
} from "lucide-react";
import { getDifficultyBadgeClass } from "../lib/utils";
import { formatDistanceToNow } from "date-fns";
import { useNavigate } from "react-router";

function SessionDetailsModal({ session, onClose, onRejoin }) {
  if (!session) return null;

  const participantCount = 1 + (session.participants?.length || 0);
  const startedAt = session.createdAt
    ? new Date(session.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
    : "N/A";
  const updatedAt = session.updatedAt
    ? new Date(session.updatedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
    : "N/A";

  return (
    <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="card bg-base-100 w-full max-w-xl border border-base-300 shadow-2xl">
        <div className="card-body p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-xl font-black mb-1">Session Details</h3>
              <p className="text-sm text-base-content/60">{session.problem}</p>
            </div>
            <button className="btn btn-ghost btn-sm btn-circle" onClick={onClose}>
              <XIcon className="size-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
            <div className="rounded-xl border border-base-300 bg-base-200/70 p-3">
              <p className="text-xs text-base-content/60 mb-1">Status</p>
              <p className={`text-sm font-bold ${session.status === "active" ? "text-success" : "text-base-content/75"}`}>
                {session.status === "active" ? "Running" : "Completed"}
              </p>
            </div>

            <div className="rounded-xl border border-base-300 bg-base-200/70 p-3">
              <p className="text-xs text-base-content/60 mb-1">Difficulty</p>
              <span className={`badge badge-sm ${getDifficultyBadgeClass(session.difficulty)}`}>
                {session.difficulty}
              </span>
            </div>

            <div className="rounded-xl border border-base-300 bg-base-200/70 p-3">
              <p className="text-xs text-base-content/60 mb-1">Host</p>
              <p className="text-sm font-semibold flex items-center gap-1.5">
                <CrownIcon className="size-3.5" />
                {session.host?.name || "Unknown"}
              </p>
            </div>

            <div className="rounded-xl border border-base-300 bg-base-200/70 p-3">
              <p className="text-xs text-base-content/60 mb-1">Participants</p>
              <p className="text-sm font-semibold flex items-center gap-1.5">
                <UsersIcon className="size-3.5" />
                {participantCount}
              </p>
            </div>

            <div className="rounded-xl border border-base-300 bg-base-200/70 p-3">
              <p className="text-xs text-base-content/60 mb-1">Started</p>
              <p className="text-sm">{startedAt}</p>
            </div>

            <div className="rounded-xl border border-base-300 bg-base-200/70 p-3">
              <p className="text-xs text-base-content/60 mb-1">Last Activity</p>
              <p className="text-sm">{updatedAt}</p>
            </div>

            <div className="rounded-xl border border-base-300 bg-base-200/70 p-3 sm:col-span-2">
              <p className="text-xs text-base-content/60 mb-1">Meeting Code</p>
              <p className="text-sm font-mono tracking-wide">{session.meetingCode || "N/A"}</p>
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-4">
            <button className="btn btn-ghost btn-sm" onClick={onClose}>Close</button>
            {session.status === "active" && (
              <button
                className="btn btn-success btn-sm"
                onClick={() => {
                  onClose();
                  onRejoin(session._id);
                }}
              >
                Rejoin Meeting
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function RecentSessions({ sessions, isLoading, initialDetailSessionId, onDetailSessionHandled }) {
  const navigate = useNavigate();
  const [selectedSession, setSelectedSession] = useState(null);

  useEffect(() => {
    if (!initialDetailSessionId || isLoading) return;
    const target = sessions.find((session) => session._id === initialDetailSessionId);
    if (target) {
      setSelectedSession(target);
    }
    onDetailSessionHandled?.();
  }, [initialDetailSessionId, isLoading, sessions, onDetailSessionHandled]);

  return (
    <>
      <div className="card bg-base-100 border-2 border-accent/20 hover:border-accent/30 transition-colors mt-8" id="recent-sessions">
        <div className="card-body">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-gradient-to-br from-accent to-secondary rounded-xl">
              <ClockIcon className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-2xl font-black">Your Sessions</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="card relative border bg-base-200 border-base-300">
                  <div className="card-body p-5 animate-pulse">
                    <div className="flex items-start gap-3 mb-4">
                      <div className="w-12 h-12 rounded-xl bg-base-300" />
                      <div className="flex-1 min-w-0">
                        <div className="h-4 w-32 bg-base-300 rounded mb-2" />
                        <div className="h-5 w-16 bg-base-300 rounded-full" />
                      </div>
                    </div>

                    <div className="space-y-2 mb-4">
                      <div className="h-3 w-32 bg-base-300 rounded" />
                      <div className="h-3 w-28 bg-base-300 rounded" />
                      <div className="h-3 w-24 bg-base-300 rounded" />
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-base-300">
                      <div className="h-3 w-14 bg-base-300 rounded" />
                      <div className="h-7 w-20 bg-base-300 rounded-lg" />
                    </div>
                  </div>
                </div>
              ))
            ) : sessions.length > 0 ? (
              sessions.map((session) => (
                <div
                  key={session._id}
                  className={`card relative border transition-colors ${
                    session.status === "active"
                      ? "bg-success/10 border-success/30 hover:border-success/60"
                      : "bg-base-200 border-base-300 hover:border-primary/30"
                  }`}
                >
                  {session.status === "active" && (
                    <div className="absolute top-3 right-3">
                      <div className="badge badge-success gap-1">
                        <div className="w-1.5 h-1.5 bg-success rounded-full animate-pulse" />
                        ACTIVE
                      </div>
                    </div>
                  )}

                  <div className="card-body p-5">
                    <div className="flex items-start gap-3 mb-4">
                      <div
                        className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                          session.status === "active"
                            ? "bg-gradient-to-br from-success to-success/70"
                            : "bg-gradient-to-br from-primary to-secondary"
                        }`}
                      >
                        <Code2Icon className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-base mb-1 truncate">{session.problem}</h3>
                        <span
                          className={`badge badge-sm ${getDifficultyBadgeClass(session.difficulty)}`}
                        >
                          {session.difficulty}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 text-sm opacity-80 mb-4">
                      <div className="flex items-center gap-2">
                        <ClockIcon className="w-4 h-4" />
                        <span>
                          {formatDistanceToNow(new Date(session.createdAt), {
                            addSuffix: true,
                          })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <UsersIcon className="w-4 h-4" />
                        <span>
                          {1 + (session.participants?.length || 0)} participant
                          {(session.participants?.length || 0) > 0 ? "s" : ""}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CalendarDaysIcon className="w-4 h-4" />
                        <span>{new Date(session.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-base-300">
                      <span className={`text-xs font-semibold uppercase ${session.status === "active" ? "text-success" : "opacity-60"}`}>
                        {session.status === "active" ? "● Live" : "Completed"}
                      </span>
                      <button
                        onClick={() => {
                          if (session.status === "active") {
                            navigate(`/session/${session._id}`);
                            return;
                          }
                          setSelectedSession(session);
                        }}
                        className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg transition-all ${
                          session.status === "active"
                            ? "bg-success/15 text-success hover:bg-success/25"
                            : "bg-base-300/60 text-base-content/70 hover:bg-base-300"
                        }`}
                      >
                        {session.status === "active" ? "Rejoin" : "Details"}
                        <ArrowRightIcon className="size-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-full text-center py-16">
                <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-accent/20 to-secondary/20 rounded-3xl flex items-center justify-center">
                  <TrophyIcon className="w-10 h-10 text-accent/50" />
                </div>
                <p className="text-lg font-semibold opacity-70 mb-1">No meetings yet</p>
                <p className="text-sm opacity-50">Start your first meeting!</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <SessionDetailsModal
        session={selectedSession}
        onClose={() => setSelectedSession(null)}
        onRejoin={(sessionId) => navigate(`/session/${sessionId}`)}
      />
    </>
  );
}

export default RecentSessions;
