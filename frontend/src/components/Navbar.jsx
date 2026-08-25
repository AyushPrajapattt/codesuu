import { Link, useLocation } from "react-router";
import {
  LayoutDashboardIcon,
  FlaskConicalIcon,
  VideoIcon,
  ShieldIcon,
  ClockIcon,
  Loader2Icon,
} from "lucide-react";
import { UserButton } from "@clerk/clerk-react";
import { useEffect, useState, useRef } from "react";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { useMyRecentSessions } from "../hooks/useSessions";
import { useTheme } from "../hooks/useTheme";
import BrandLogo from "./BrandLogo";
import ThemeSwitcher from "./ThemeSwitcher";

// ── Scroll-direction hook ─────────────────────────────────────────────────
function useScrollBehavior() {
  const [visible, setVisible] = useState(true);
  const [atTop, setAtTop]     = useState(true);
  const lastYRef              = useRef(0);
  useEffect(() => {
    const fn = () => {
      const y = window.scrollY;
      setAtTop(y < 12);
      if (y > lastYRef.current + 6 && y > 80) setVisible(false);
      else if (y < lastYRef.current - 6) setVisible(true);
      lastYRef.current = y;
    };
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []); // stable — no deps needed, lastY lives in ref
  return { visible, atTop };
}

// ── Role badge ─────────────────────────────────────────────────────────────
function RoleBadge({ isAdmin }) {
  if (!isAdmin) return null;
  return (
    <span
      className="hidden sm:flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest border"
      style={{
        background: "linear-gradient(135deg,#6366f1 0%,#8b5cf6 100%)",
        borderColor: "#6366f1",
        color: "#fff",
        letterSpacing: "0.1em",
      }}
    >
      <ShieldIcon className="size-2.5" />
      Admin
    </span>
  );
}

function Navbar() {
  const location = useLocation();
  const isActive = (p) => location.pathname.startsWith(p);
  const isMeetingsPage = location.pathname.startsWith("/meetings");
  const { visible, atTop } = useScrollBehavior();
  const { activeTheme } = useTheme();
  const { isAdmin } = useCurrentUser();
  const { data: recentData, isLoading: loadingRecent } = useMyRecentSessions(isMeetingsPage);
  const quickSessions = (recentData?.sessions || []).slice(0, 5);

  // Dashboard link goes to correct page based on role
  const dashboardPath = isAdmin ? "/admin" : "/dashboard";
  const DashboardIcon = isAdmin ? ShieldIcon : LayoutDashboardIcon;

  // Static color map for Tailwind JIT compatibility (dynamic class strings won't be picked up)
  const colorMap = {
    primary:   { active: "text-primary bg-primary/10",   underline: "bg-primary" },
    secondary: { active: "text-secondary bg-secondary/10", underline: "bg-secondary" },
    accent:    { active: "text-accent bg-accent/10",     underline: "bg-accent" },
    success:   { active: "text-success bg-success/10",   underline: "bg-success" },
  };

  const link = (to, Icon, label, color) => {
    const c = colorMap[color] || colorMap.primary;
    return (
      <Link
        to={to}
        className={`
          relative flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200
          ${isActive(to) ? c.active : "text-base-content/55 hover:text-base-content hover:bg-base-200"}
        `}
      >
        <Icon className="size-4 shrink-0" />
        <span className="hidden sm:inline">{label}</span>
        {isActive(to) && (
          <span className={`absolute -bottom-px left-3 right-3 h-0.5 rounded-full ${c.underline} opacity-70`} />
        )}
      </Link>
    );
  };

  return (
    <nav
      className={`
        fixed top-0 left-0 right-0 z-50 transition-all duration-300 ease-in-out
        ${visible ? "translate-y-0" : "-translate-y-full"}
        ${atTop ? "bg-base-100/80 shadow-none border-b border-transparent" : "bg-base-100/95 shadow-md border-b border-base-300/60 backdrop-blur-xl"}
      `}
    >
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
        {/* LOGO */}
        <Link to="/" className="hover:scale-[1.02] transition-transform duration-200">
          <BrandLogo size={34} tone={activeTheme.logoTone} showTagline />
        </Link>

        {/* NAV LINKS */}
        <div className="flex items-center gap-0.5">
          {link("/playground", FlaskConicalIcon, "Playground", "primary")}
          {link("/meetings",   VideoIcon,         "Meet",        "secondary")}
          {link(dashboardPath, DashboardIcon,      isAdmin ? "Admin" : "Dashboard", "accent")}

          <RoleBadge isAdmin={isAdmin} />
          <div className="w-px h-5 bg-base-300 mx-2" />
          <ThemeSwitcher compact />
          <UserButton />
        </div>
      </div>

      {isMeetingsPage && (
        <div className="border-t border-base-300/40 bg-base-100/95">
          <div className="max-w-7xl mx-auto px-4 py-2 flex items-center gap-2 overflow-x-auto">
            <div className="shrink-0 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-base-content/55">
              <ClockIcon className="size-3.5" />
              Recent Sessions
            </div>

            {loadingRecent ? (
              <div className="shrink-0 flex items-center gap-1 text-xs text-base-content/55">
                <Loader2Icon className="size-3.5 animate-spin" />
                Loading...
              </div>
            ) : quickSessions.length > 0 ? (
              quickSessions.map((session) => (
                <Link
                  key={session._id}
                  to={session.status === "active" ? `/session/${session._id}` : `/meetings?details=${session._id}`}
                  className={`shrink-0 inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs transition-colors ${
                    session.status === "active"
                      ? "border-success/40 bg-success/10 text-success hover:bg-success/20"
                      : "border-base-300 bg-base-200/70 text-base-content/75 hover:bg-base-200"
                  }`}
                >
                  <span className="max-w-28 truncate font-medium">{session.problem}</span>
                  <span className={`badge badge-xs ${session.status === "active" ? "badge-success" : "badge-ghost"}`}>
                    {session.status === "active" ? "Rejoin" : "Details"}
                  </span>
                </Link>
              ))
            ) : (
              <span className="text-xs text-base-content/45">No recent sessions yet</span>
            )}
          </div>
        </div>
      )}

      {/* gradient underline */}
      <div className="h-px bg-gradient-to-r from-primary/30 via-secondary/40 to-accent/30" />
    </nav>
  );
}

export default Navbar;
