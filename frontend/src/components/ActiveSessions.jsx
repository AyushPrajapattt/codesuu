import {
  ArrowRightIcon, Code2Icon, CrownIcon, SparklesIcon, UsersIcon, ZapIcon, LoaderIcon,
} from "lucide-react";
import { Link } from "react-router";
import { getDifficultyBadgeClass } from "../lib/utils";

function ActiveSessions({ sessions, isLoading, isUserInSession }) {
  const getCount    = (s) => 1 + (s.participants?.length || 0);
  const getCapacity = (s) => s.maxParticipants || 2;
  const isFull      = (s) => getCount(s) >= getCapacity(s) && !isUserInSession(s);

  return (
    <div className="lg:col-span-2 card bg-base-100 border-2 border-primary/20 hover:border-primary/30 h-full">
      <div className="card-body">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-primary to-secondary rounded-xl">
              <ZapIcon className="size-5" />
            </div>
            <h2 className="text-2xl font-black">Live Meetings</h2>
          </div>
          <div className="flex items-center gap-2">
            <div className="size-2 bg-success rounded-full animate-pulse" />
            <span className="text-sm font-medium text-success">{sessions.length} active</span>
          </div>
        </div>

        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <LoaderIcon className="size-10 animate-spin text-primary" />
            </div>
          ) : sessions.length > 0 ? (
            sessions.map((session) => {
              const count    = getCount(session);
              const capacity = getCapacity(session);
              const pct      = Math.round((count / capacity) * 100);
              const full     = isFull(session);

              return (
                <div key={session._id} className="card bg-base-200 border-2 border-base-300 hover:border-primary/50">
                  <div className="flex items-center justify-between gap-4 p-5">
                    <div className="flex items-center gap-4 flex-1">
                      <div className="relative size-14 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                        <Code2Icon className="size-7 text-white" />
                        <div className="absolute -top-1 -right-1 size-4 bg-success rounded-full border-2 border-base-100" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-bold text-lg truncate">{session.problem}</h3>
                          <span className={`badge badge-sm ${getDifficultyBadgeClass(session.difficulty)}`}>
                            {session.difficulty[0].toUpperCase() + session.difficulty.slice(1)}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-sm opacity-80 mb-1">
                          <div className="flex items-center gap-1.5">
                            <CrownIcon className="size-4" />
                            <span className="font-medium">{session.host?.name}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <UsersIcon className="size-4" />
                            <span className="text-xs">{count}/{capacity}</span>
                          </div>
                          {full
                            ? <span className="badge badge-error badge-sm">FULL</span>
                            : <span className="badge badge-success badge-sm">OPEN</span>}
                        </div>
                        {/* Capacity bar */}
                        <div className="w-32 rounded-full overflow-hidden" style={{ height: 3, background: "rgba(255,255,255,0.1)" }}>
                          <div className="h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, background: pct >= 90 ? "#ea4335" : pct >= 60 ? "#fbbc04" : "#34a853" }} />
                        </div>
                      </div>
                    </div>

                    {full ? (
                      <button className="btn btn-disabled btn-sm">Full</button>
                    ) : (
                      <Link to={`/session/${session._id}`} className="btn btn-primary btn-sm gap-2">
                        {isUserInSession(session) ? "Rejoin" : "Join"}
                        <ArrowRightIcon className="size-4" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-16">
              <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-primary/20 to-secondary/20 rounded-3xl flex items-center justify-center">
                <SparklesIcon className="w-10 h-10 text-primary/50" />
              </div>
              <p className="text-lg font-semibold opacity-70 mb-1">No active meetings</p>
              <p className="text-sm opacity-50">Start a new meeting to collaborate!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ActiveSessions;
