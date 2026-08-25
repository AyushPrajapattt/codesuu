import { LockIcon, ShieldCheckIcon, ClockIcon, GlobeIcon, ShieldIcon, UsersIcon } from "lucide-react";

// Shows security indicators for a session card or session page
export function SecurityBadges({ session, compact = false }) {
  if (!session) return null;

  const badges = [];

  if (session.passwordEnabled) {
    badges.push({ icon: LockIcon, label: "Password", color: "text-warning", bg: "bg-warning/10 border-warning/30" });
  }
  if (session.waitingRoomEnabled) {
    badges.push({ icon: ClockIcon, label: "Waiting Room", color: "text-info", bg: "bg-info/10 border-info/30" });
  }
  if (session.e2eEnabled) {
    badges.push({ icon: ShieldCheckIcon, label: "E2E Encrypted", color: "text-success", bg: "bg-success/10 border-success/30" });
  }
  if (session.geoRestriction?.enabled) {
    badges.push({ icon: GlobeIcon, label: `Geo (${session.geoRestriction.allowedCountries?.length || 0} regions)`, color: "text-accent", bg: "bg-accent/10 border-accent/30" });
  }

  if (badges.length === 0) {
    return compact ? null : (
      <div className="flex items-center gap-1.5 text-xs text-base-content/40">
        <ShieldIcon className="size-3" /> Open meeting
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {badges.map(({ icon: Icon, label, color, bg }) => (
        <span key={label} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${bg} ${color}`}>
          <Icon className="size-3" />{!compact && label}
        </span>
      ))}
    </div>
  );
}

// Just the meeting code display
export function MeetingCodeBadge({ code }) {
  if (!code) return null;
  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-base-200 rounded-lg border border-base-300">
      <UsersIcon className="size-3.5 text-base-content/50" />
      <code className="text-sm font-bold tracking-widest text-base-content/70">{code}</code>
    </div>
  );
}
