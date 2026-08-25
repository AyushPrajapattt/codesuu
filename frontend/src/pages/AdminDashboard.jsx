import { useState, useEffect, useCallback, useRef } from "react";
import { useUser } from "@clerk/clerk-react";
import { useNavigate } from "react-router";
import {
  ShieldIcon, UsersIcon, VideoIcon, ActivityIcon, AlertTriangleIcon,
  GlobeIcon, TrendingUpIcon, RefreshCwIcon, CircleXIcon,
  FlagIcon, ClockIcon, ZapIcon,
  ChevronLeftIcon, ChevronRightIcon, SearchIcon,
  BanIcon, ServerIcon, ChartColumnIcon,
  LockIcon, TrashIcon, CrownIcon,
  UserXIcon, ShieldOffIcon, DownloadIcon,
  CheckIcon, ShieldAlertIcon,
} from "lucide-react";
import BrandLogo from "../components/BrandLogo";
import ThemeSwitcher from "../components/ThemeSwitcher";
import { useTheme } from "../hooks/useTheme";
import axiosInstance from "../lib/axios";
import toast from "react-hot-toast";
import { AIModerationPanel } from "../components/AIModerationPanel";
import { SessionMonitoringDashboard } from "../components/SessionMonitoringDashboard";

// ── Colors ────────────────────────────────────────────────────────────────────
const SEV_COLOR  = { info: "text-info", warn: "text-warning", critical: "text-error" };
const SEV_BADGE  = { info: "badge-info", warn: "badge-warning", critical: "badge-error" };
const ACTION_COLOR = {
  session_create: "text-success", session_join: "text-info",
  session_end: "text-base-content/60", content_violation: "text-error",
  geo_blocked: "text-orange-400", rate_limited: "text-warning",
  password_fail: "text-error", captcha_fail: "text-warning",
  otp_fail: "text-error", session_report: "text-error",
  session_terminate: "text-error", code_execute: "text-primary",
  auth_activity: "text-info",
  admin_role_change: "text-secondary", admin_user_ban: "text-error",
  admin_user_unban: "text-success",
};

// ── Stat card ─────────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, sub, color = "text-primary", bg = "from-primary/10 to-primary/5", alert = false, onClick }) {
  return (
    <div
      onClick={onClick}
      className={`card bg-gradient-to-br ${bg} border ${alert && value > 0 ? "border-error/40" : "border-base-300"} shadow-sm p-5 ${onClick ? "cursor-pointer hover:scale-[1.02] transition-transform" : ""}`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-base-content/50 font-medium uppercase tracking-wide mb-1">{label}</p>
          <p className={`text-3xl font-black ${color}`}>{value ?? "—"}</p>
          {sub && <p className="text-xs text-base-content/40 mt-1">{sub}</p>}
        </div>
        <div className={`size-10 rounded-xl bg-gradient-to-br ${bg} border border-base-300 flex items-center justify-center`}>
          <Icon className={`size-5 ${color}`} />
        </div>
      </div>
    </div>
  );
}

// ── Bar chart (CSS) ───────────────────────────────────────────────────────────
function BarChart({ data, colorClass = "bg-primary", labelKey = "_id" }) {
  if (!data?.length) return <div className="text-center text-base-content/30 py-4 text-sm">No data yet</div>;
  const max = Math.max(...data.map(d => d.count), 1);
  return (
    <div className="flex items-end gap-1.5 h-24">
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1">
          <span className="text-[9px] text-base-content/40 font-mono">{d.count}</span>
          <div
            className={`w-full rounded-t ${colorClass} opacity-80 hover:opacity-100 transition`}
            style={{ height: `${Math.max(4, (d.count / max) * 72)}px` }}
            title={`${d[labelKey] || "?"}: ${d.count}`}
          />
        </div>
      ))}
    </div>
  );
}

// ── Log row ───────────────────────────────────────────────────────────────────
function LogRow({ log }) {
  return (
    <tr className="hover:bg-base-200/50 transition text-xs">
      <td className="py-2 px-3 font-mono text-base-content/40 whitespace-nowrap">
        {new Date(log.createdAt).toLocaleString()}
      </td>
      <td className="py-2 px-3">
        <span className={`font-semibold ${SEV_COLOR[log.severity] || "text-base-content"}`}>
          {log.action?.replace(/_/g, " ")}
        </span>
      </td>
      <td className="py-2 px-3">
        <span className={`badge badge-sm ${SEV_BADGE[log.severity] || "badge-ghost"}`}>{log.severity}</span>
      </td>
      <td className="py-2 px-3 text-base-content/60">{log.userId?.name || log.clerkId?.slice(0, 10) || "—"}</td>
      <td className="py-2 px-3 font-mono text-base-content/40">{log.ip || "—"}</td>
      <td className="py-2 px-3 text-base-content/40">{log.country || "—"}</td>
      <td className="py-2 px-3 text-base-content/50 max-w-xs truncate">
        {log.sessionId?.problem || log.metadata?.reason || "—"}
      </td>
    </tr>
  );
}

// ── User row ──────────────────────────────────────────────────────────────────
function UserRow({ user, currentUser, onRoleChange, onStatusChange, onDelete }) {
  const isSelf = user.clerkId === currentUser?.id;
  const isAdmin = user.role === "admin";

  return (
    <tr className={`hover:bg-base-200/50 transition text-xs ${!user.isActive ? "opacity-50" : ""}`}>
      <td className="py-2 px-3">
        <div className="flex items-center gap-2">
          {user.profileImage
            ? <img src={user.profileImage} className="size-7 rounded-full object-cover" alt={user.name} />
            : <div className="size-7 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold">{user.name?.[0]}</div>
          }
          <div>
            <div className="flex items-center gap-1">
              <span className="font-medium">{user.name}</span>
              {isAdmin && <CrownIcon className="size-3 text-warning" />}
              {isSelf && <span className="badge badge-xs badge-primary">you</span>}
            </div>
            <div className="text-base-content/40">{user.email}</div>
          </div>
        </div>
      </td>
      <td className="py-2 px-3">
        <span className={`badge badge-sm ${isAdmin ? "badge-warning" : "badge-ghost"} capitalize`}>
          {user.role || "user"}
        </span>
      </td>
      <td className="py-2 px-3">
        <span className={`badge badge-sm ${user.isActive !== false ? "badge-success" : "badge-error"}`}>
          {user.isActive !== false ? "Active" : "Banned"}
        </span>
      </td>
      <td className="py-2 px-3 text-base-content/40">{new Date(user.createdAt).toLocaleDateString()}</td>
      <td className="py-2 px-3 text-base-content/40">
        {user.lastActivity
          ? new Date(user.lastActivity).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
          : "Never"}
      </td>
      <td className="py-2 px-3">
        <span className={ACTION_COLOR[user.lastAction] || "text-base-content/40"}>
          {user.lastAction?.replace(/_/g, " ") || "—"}
        </span>
      </td>
      <td className="py-2 px-3 text-base-content/40">{user.sessionCount ?? 0}</td>
      <td className="py-2 px-3">
        <div className="flex items-center gap-1">
          {!isSelf && (
            <>
              <button
                title={isAdmin ? "Demote to user" : "Promote to admin"}
                onClick={() => onRoleChange(user._id, isAdmin ? "user" : "admin")}
                className={`btn btn-xs ${isAdmin ? "btn-warning" : "btn-outline"} gap-1`}
              >
                {isAdmin ? <ShieldOffIcon className="size-3" /> : <CrownIcon className="size-3" />}
              </button>
              <button
                title={user.isActive !== false ? "Ban user" : "Unban user"}
                onClick={() => onStatusChange(user._id, user.isActive === false)}
                className={`btn btn-xs ${user.isActive !== false ? "btn-error" : "btn-success"} gap-1`}
              >
                {user.isActive !== false ? <BanIcon className="size-3" /> : <CheckIcon className="size-3" />}
              </button>
              <button
                title="Delete user"
                onClick={() => onDelete(user._id, user.name)}
                className="btn btn-xs btn-ghost text-error"
              >
                <TrashIcon className="size-3" />
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const { user } = useUser();
  const navigate = useNavigate();
  const { activeTheme } = useTheme();

  const [view, setView]           = useState("overview");
  const [stats, setStats]         = useState(null);
  const [health, setHealth]       = useState(null);
  const [logs, setLogs]           = useState([]);
  const [logTotal, setLogTotal]   = useState(0);
  const [logPage, setLogPage]     = useState(1);
  const [sessions, setSessions]   = useState([]);
  const [sessTotal, setSessTotal] = useState(0);
  const [sessPage, setSessPage]   = useState(1);
  const [sessFilter, setSessFilter] = useState("");
  const [users, setUsers]         = useState([]);
  const [userTotal, setUserTotal] = useState(0);
  const [userPage, setUserPage]   = useState(1);
  const [reports, setReports]     = useState([]);
  const [reportTotal, setReportTotal] = useState(0);
  const [pendingBanCount, setPendingBanCount] = useState(0);
  const [suspicious, setSuspicious] = useState([]);
  const [breakdown, setBreakdown] = useState([]);
  const [byCountry, setByCountry] = useState([]);
  const [byHour, setByHour]       = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [filterSev, setFilterSev] = useState("");
  const [filterAction, setFilterAction] = useState("");
  const [searchQ, setSearchQ]     = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [termReason, setTermReason] = useState("");
  const [termTarget, setTermTarget] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const refreshIntervalRef = useRef(null);

  // ── Fetch helpers ─────────────────────────────────────────────────────────
  const fetchStats = useCallback(async () => {
    try {
      const [{ data: s }, { data: h }, bansRes] = await Promise.all([
        axiosInstance.get("/admin/stats"),
        axiosInstance.get("/admin/health").catch(() => ({ data: null })),
        axiosInstance.get("/moderation/bans/pending").catch(() => ({ data: { bans: [] } })),
      ]);
      setStats(s);
      setHealth(h);
      setPendingBanCount(bansRes.data?.bans?.length || 0);
    } catch (e) {
      if (e.response?.status === 403) setError("Access denied. You are not an admin.");
      else if (e.response?.status === 503) setError("Admin not configured. Set ADMIN_CLERK_IDS in backend/.env");
      else setError("Failed to load admin data. Check your connection.");
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    try {
      const params = { page: logPage, limit: 50 };
      if (filterSev)    params.severity = filterSev;
      if (filterAction) params.action   = filterAction;
      const { data } = await axiosInstance.get("/admin/logs", { params });
      setLogs(data.logs);
      setLogTotal(data.total);
    } catch { toast.error("Failed to load logs"); }
  }, [logPage, filterSev, filterAction]);

  const fetchSessions = useCallback(async () => {
    try {
      const params = { page: sessPage, limit: 20 };
      if (sessFilter) params.status = sessFilter;
      const { data } = await axiosInstance.get("/admin/sessions", { params });
      setSessions(data.sessions);
      setSessTotal(data.total);
    } catch { toast.error("Failed to load sessions"); }
  }, [sessPage, sessFilter]);

  const fetchUsers = useCallback(async () => {
    try {
      const params = { page: userPage, limit: 20 };
      if (searchQ)    params.q    = searchQ;
      if (roleFilter) params.role = roleFilter;
      const { data } = await axiosInstance.get("/admin/users", { params });
      setUsers(data.users);
      setUserTotal(data.total);
    } catch { toast.error("Failed to load users"); }
  }, [userPage, searchQ, roleFilter]);

  const [showResolvedReports, setShowResolvedReports] = useState(false);

  const fetchReports = useCallback(async () => {
    try {
      const { data } = await axiosInstance.get("/admin/reports", {
        params: { resolved: showResolvedReports ? "true" : "false" },
      });
      setReports(data.reports);
      setReportTotal(data.total || data.reports.length);
    } catch { toast.error("Failed to load reports"); }
  }, [showResolvedReports]);

  const fetchSuspicious = useCallback(async () => {
    try {
      const [suspRes, bdRes] = await Promise.all([
        axiosInstance.get("/admin/suspicious"),
        axiosInstance.get("/admin/breakdown"),
      ]);
      setSuspicious(suspRes.data.suspiciousIps);
      setBreakdown(bdRes.data.breakdown);
      setByCountry(bdRes.data.byCountry);
      setByHour(bdRes.data.byHour || []);
    } catch { toast.error("Failed to load threat data"); }
  }, []);

  // ── Auto-refresh ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (autoRefresh) {
      refreshIntervalRef.current = setInterval(() => {
        fetchStats();
        if (view === "logs")       fetchLogs();
        if (view === "sessions")   fetchSessions();
      }, 15_000);
    }
    return () => clearInterval(refreshIntervalRef.current);
  }, [autoRefresh, view, fetchStats, fetchLogs, fetchSessions]);

  // ── Initial load ──────────────────────────────────────────────────────────
  useEffect(() => {
    setLoading(true);
    fetchStats().finally(() => setLoading(false));
  }, [fetchStats]);

  useEffect(() => {
    if (view === "logs")       fetchLogs();
    if (view === "sessions")   fetchSessions();
    if (view === "users")      fetchUsers();
    if (view === "suspicious") fetchSuspicious();
  }, [view, fetchLogs, fetchSessions, fetchUsers, fetchSuspicious]);

  // Re-fetch reports when the resolved/unresolved toggle changes
  // fetchReports already has showResolvedReports in its useCallback deps, so
  // changing the toggle updates fetchReports which then re-triggers this effect.
  useEffect(() => {
    if (view === "reports") fetchReports();
  }, [fetchReports, view]); // eslint-disable-line

  // ── Actions ───────────────────────────────────────────────────────────────
  const terminateSession = async (id) => {
    try {
      await axiosInstance.post(`/admin/sessions/${id}/terminate`, { reason: termReason || "Admin action" });
      toast.success("Session terminated");
      setTermTarget(null);
      fetchSessions();
      fetchStats();
    } catch (e) { toast.error(e.response?.data?.error || "Failed"); }
  };

  const handleRoleChange = async (userId, newRole) => {
    if (!window.confirm(`Change this user to ${newRole}?`)) return;
    try {
      const { data } = await axiosInstance.patch(`/admin/users/${userId}/role`, { role: newRole });
      toast.success(data.message);
      fetchUsers();
    } catch (e) { toast.error(e.response?.data?.error || "Failed"); }
  };

  const handleStatusChange = async (userId, makeActive) => {
    const action = makeActive ? "unban" : "ban";
    if (!window.confirm(`${action === "ban" ? "Ban" : "Unban"} this user?`)) return;

    let reason = makeActive ? "Admin unbanned" : "Policy violation";
    if (!makeActive) {
      const input = window.prompt("Enter ban reason (this will be shown to the user):", "Policy violation");
      if (input === null) return;
      reason = input.trim() || "No reason provided by admin.";
    }

    try {
      const { data } = await axiosInstance.patch(`/admin/users/${userId}/status`, {
        isActive: makeActive,
        reason,
      });
      toast.success(data.message);
      fetchUsers();
      fetchStats();
    } catch (e) { toast.error(e.response?.data?.error || "Failed"); }
  };

  const handleDeleteUser = async (userId, name) => {
    if (!window.confirm(`Permanently delete user "${name}"? This cannot be undone.`)) return;
    try {
      const { data } = await axiosInstance.delete(`/admin/users/${userId}`);
      toast.success(data.message);
      fetchUsers();
      fetchStats();
    } catch (e) { toast.error(e.response?.data?.error || "Failed"); }
  };

  const handleResolveReport = async (reportId) => {
    try {
      await axiosInstance.patch(`/admin/reports/${reportId}/resolve`, { note: "Reviewed by admin" });
      toast.success("Report resolved");
      fetchReports();
      fetchStats(); // refresh badge counts
    } catch (e) { toast.error(e.response?.data?.error || "Failed"); }
  };

  const exportLogs = () => {
    const csv = [
      ["Time", "Action", "Severity", "User", "IP", "Country", "Session"].join(","),
      ...logs.map(l => [
        new Date(l.createdAt).toISOString(),
        l.action, l.severity,
        l.userId?.name || l.clerkId || "",
        l.ip || "", l.country || "",
        l.sessionId?.problem || "",
      ].map(v => `"${v}"`).join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = `codesuu-logs-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success("Logs exported");
  };

  // ── Nav ───────────────────────────────────────────────────────────────────
  const navItem = (id, label, Icon, badge = null) => (
    <button
      onClick={() => setView(id)}
      className={`flex items-center gap-3 w-full px-4 py-3 rounded-xl text-sm font-medium transition-all ${view === id ? "bg-primary text-primary-content shadow" : "text-base-content/65 hover:bg-base-200 hover:text-base-content"}`}
    >
      <Icon className="size-4 shrink-0" />
      <span className="flex-1 text-left">{label}</span>
      {badge != null && badge > 0 && (
        <span className="bg-error text-white text-xs rounded-full px-1.5 py-0.5 font-bold min-w-5 text-center">{badge}</span>
      )}
    </button>
  );

  if (error) return (
    <div className="min-h-screen bg-base-300 flex items-center justify-center">
      <div className="card bg-base-100 shadow-xl p-8 text-center max-w-md">
        <AlertTriangleIcon className="size-12 text-error mx-auto mb-4" />
        <h2 className="text-xl font-bold mb-2">Admin Access Error</h2>
        <p className="text-base-content/60 mb-6">{error}</p>
        <button className="btn btn-primary" onClick={() => navigate("/dashboard")}>Back to Dashboard</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-base-300 flex">
      {/* ── Sidebar ── */}
      <aside className="w-64 bg-base-100 border-r border-base-300 flex flex-col sticky top-0 h-screen overflow-y-auto shrink-0">
        <div className="p-4 border-b border-base-300">
          <div className="flex items-center gap-2.5 mb-1">
            <BrandLogo size={28} tone={activeTheme.logoTone} showTagline={false} />
          </div>
          <div className="flex items-center gap-1.5 mt-2">
            <ShieldIcon className="size-4 text-error" />
            <span className="text-xs font-bold text-error uppercase tracking-widest">Admin Panel</span>
          </div>
          {health && (
            <div className={`flex items-center gap-1.5 mt-2 text-xs ${health.status === "ok" ? "text-success" : "text-error"}`}>
              <div className={`size-2 rounded-full ${health.status === "ok" ? "bg-success animate-pulse" : "bg-error"}`} />
              System {health.status === "ok" ? "healthy" : "error"} · {Math.round(health.uptime / 60)}m uptime
            </div>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItem("overview",   "Overview",          ChartColumnIcon, stats?.criticalLogs24h)}
          {navItem("logs",       "Activity Logs",     ActivityIcon)}
          {navItem("sessions",   "Sessions",          VideoIcon, stats?.activeSessions)}
          {navItem("users",      "Users",             UsersIcon, stats?.bannedCount)}
          {navItem("reports",    "Reports",           FlagIcon,  showResolvedReports ? 0 : (reportTotal || reports.length))}
          {navItem("ai_safety",  "AI Safety & Bans",  ShieldAlertIcon, (stats?.violations24h || 0) + pendingBanCount)}
          {navItem("suspicious", "Threat Intel",      AlertTriangleIcon, suspicious?.filter(s => s.count >= 5).length)}
        </nav>

        <div className="p-4 border-t border-base-300 space-y-2">
          <ThemeSwitcher align="start" className="w-full" buttonClassName="w-full justify-between" />
          <label className="flex items-center gap-2 text-xs text-base-content/60 cursor-pointer">
            <input type="checkbox" className="toggle toggle-xs toggle-success" checked={autoRefresh} onChange={e => setAutoRefresh(e.target.checked)} />
            Auto-refresh (15s)
          </label>
          <div className="flex items-center gap-2 text-xs text-base-content/40">
            <div className="size-6 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold">{user?.firstName?.[0]}</div>
            <div>
              <p className="font-medium text-base-content/70">{user?.firstName} {user?.lastName}</p>
              <p className="text-error text-[10px] uppercase font-bold">Administrator</p>
            </div>
          </div>
          <button onClick={() => navigate("/dashboard")} className="btn btn-sm btn-ghost w-full gap-2 justify-start">
            <ChevronLeftIcon className="size-4" />Back to App
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="flex-1 overflow-auto">
        {/* Top bar */}
        <div className="sticky top-0 bg-base-100/90 backdrop-blur border-b border-base-300 px-6 py-3 flex items-center justify-between z-10">
          <h1 className="font-black text-lg capitalize">{view === "suspicious" ? "Threat Intelligence" : view.replace(/_/g, " ")}</h1>
          <div className="flex items-center gap-2">
            <button onClick={() => { fetchStats(); if (view !== "overview") { if (view === "logs") fetchLogs(); else if (view === "sessions") fetchSessions(); else if (view === "users") fetchUsers(); else if (view === "reports") fetchReports(); else fetchSuspicious(); }}} className="btn btn-sm btn-ghost gap-1">
              <RefreshCwIcon className="size-4" />Refresh
            </button>
            {stats && (
              <div className={`flex items-center gap-1.5 text-xs ${autoRefresh ? "text-success" : "text-base-content/40"}`}>
                <div className={`size-2 rounded-full ${autoRefresh ? "bg-success animate-pulse" : "bg-base-content/20"}`} />
                {autoRefresh ? "Live" : "Manual"}
              </div>
            )}
          </div>
        </div>

        <div className="p-6">

          {/* ── OVERVIEW ── */}
          {view === "overview" && (
            <div className="space-y-6">
              {loading ? (
                <div className="flex justify-center py-20"><span className="loading loading-spinner loading-lg text-primary" /></div>
              ) : (
                <>
                  {/* Key metrics */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard icon={UsersIcon}        label="Total Users"     value={stats?.totalUsers}      color="text-primary"  bg="from-primary/10 to-primary/5"   onClick={() => setView("users")} />
                    <StatCard icon={VideoIcon}         label="Active Sessions" value={stats?.activeSessions}  color="text-success"  bg="from-success/10 to-success/5"   onClick={() => setView("sessions")} />
                    <StatCard icon={AlertTriangleIcon} label="Critical (24h)"  value={stats?.criticalLogs24h} color="text-error"    bg="from-error/10 to-error/5"       alert onClick={() => setView("logs")} />
                    <StatCard icon={FlagIcon}          label="Violations (24h)"value={stats?.violations24h}   color="text-warning"  bg="from-warning/10 to-warning/5"   alert onClick={() => setView("reports")} />
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard icon={GlobeIcon}    label="Geo Blocks (24h)"  value={stats?.geoBlocks24h}  color="text-orange-400" bg="from-orange-400/10 to-orange-400/5" />
                    <StatCard icon={ZapIcon}      label="Rate Limited (24h)" value={stats?.rateLimit24h}  color="text-yellow-400" bg="from-yellow-400/10 to-yellow-400/5" />
                    <StatCard icon={UserXIcon}    label="Pending Bans"      value={pendingBanCount}      color="text-error"      bg="from-error/10 to-error/5" alert={pendingBanCount > 0} onClick={() => setView("ai_safety")} />
                    <StatCard icon={TrendingUpIcon}label="New Users (7d)"   value={stats?.newUsers7d}    color="text-info"       bg="from-info/10 to-info/5" />
                  </div>

                  {/* Role & status overview */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="card bg-base-100 shadow p-5">
                      <h3 className="font-bold mb-3 text-sm flex items-center gap-2"><CrownIcon className="size-4 text-warning" />User Roles</h3>
                      <div className="flex gap-4">
                        <div className="text-center">
                          <p className="text-2xl font-black text-warning">{stats?.adminCount ?? 0}</p>
                          <p className="text-xs text-base-content/50">Admins</p>
                        </div>
                        <div className="text-center">
                          <p className="text-2xl font-black text-primary">{(stats?.totalUsers ?? 0) - (stats?.adminCount ?? 0)}</p>
                          <p className="text-xs text-base-content/50">Users</p>
                        </div>
                        <div className="text-center">
                          <p className="text-2xl font-black text-error">{stats?.bannedCount ?? 0}</p>
                          <p className="text-xs text-base-content/50">Banned</p>
                        </div>
                      </div>
                    </div>
                    <div className="card bg-base-100 shadow p-5">
                      <h3 className="font-bold mb-3 text-sm flex items-center gap-2"><ActivityIcon className="size-4 text-info" />Events (24h)</h3>
                      <p className="text-3xl font-black text-info">{stats?.logs24h ?? 0}</p>
                      <p className="text-xs text-base-content/50 mt-1">total logged events</p>
                    </div>
                    {health && (
                      <div className="card bg-base-100 shadow p-5">
                        <h3 className="font-bold mb-3 text-sm flex items-center gap-2"><ServerIcon className="size-4 text-success" />System Health</h3>
                        <div className="space-y-1 text-xs text-base-content/60">
                          <div className="flex justify-between"><span>DB</span><span className={health.db === "ok" ? "text-success" : "text-error"}>{health.db}</span></div>
                          <div className="flex justify-between"><span>Uptime</span><span>{Math.round(health.uptime / 60)}m</span></div>
                          <div className="flex justify-between"><span>Memory</span><span>{Math.round(health.memory?.heapUsed / 1024 / 1024)}MB</span></div>
                          <div className="flex justify-between"><span>Events/hr</span><span>{health.logsPerHour}</span></div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sessions chart */}
                  {stats?.sessionsByDay?.length > 0 && (
                    <div className="card bg-base-100 shadow p-5">
                      <h3 className="font-bold mb-4 flex items-center gap-2"><ChartColumnIcon className="size-4 text-primary" />Sessions Created (Last 7 Days)</h3>
                      <BarChart data={stats.sessionsByDay} colorClass="bg-primary" />
                      <div className="flex justify-between text-xs text-base-content/40 mt-2">
                        {stats.sessionsByDay.map(d => <span key={d._id}>{d._id?.slice(5)}</span>)}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ── LOGS ── */}
          {view === "logs" && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <select className="select select-bordered select-sm" value={filterSev} onChange={e => { setFilterSev(e.target.value); setLogPage(1); }}>
                  <option value="">All severities</option>
                  <option value="info">Info</option>
                  <option value="warn">Warning</option>
                  <option value="critical">Critical</option>
                </select>
                <select className="select select-bordered select-sm" value={filterAction} onChange={e => { setFilterAction(e.target.value); setLogPage(1); }}>
                  <option value="">All actions</option>
                  {["session_create","session_join","code_execute","content_violation","geo_blocked","rate_limited","password_fail","captcha_fail","otp_fail","session_report","admin_role_change","admin_user_ban"].map(a => (
                    <option key={a} value={a}>{a.replace(/_/g," ")}</option>
                  ))}
                </select>
                <button onClick={fetchLogs} className="btn btn-sm btn-outline gap-1"><RefreshCwIcon className="size-3" />Load</button>
                <button onClick={exportLogs} className="btn btn-sm btn-outline gap-1" disabled={!logs.length}><DownloadIcon className="size-3" />Export CSV</button>
                <span className="ml-auto text-sm text-base-content/50 self-center">{logTotal.toLocaleString()} total logs</span>
              </div>

              <div className="card bg-base-100 shadow overflow-x-auto">
                <table className="table table-compact w-full">
                  <thead>
                    <tr className="text-xs"><th>Time</th><th>Action</th><th>Severity</th><th>User</th><th>IP</th><th>Country</th><th>Details</th></tr>
                  </thead>
                  <tbody>
                    {logs.length === 0
                      ? <tr><td colSpan={7} className="text-center py-8 text-base-content/40">No logs found</td></tr>
                      : logs.map(log => <LogRow key={log._id} log={log} />)
                    }
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between">
                <button className="btn btn-sm btn-outline gap-1" disabled={logPage <= 1} onClick={() => setLogPage(p => p - 1)}><ChevronLeftIcon className="size-4" />Prev</button>
                <span className="text-sm text-base-content/50">Page {logPage} / {Math.max(1, Math.ceil(logTotal / 50))}</span>
                <button className="btn btn-sm btn-outline gap-1" disabled={logPage * 50 >= logTotal} onClick={() => setLogPage(p => p + 1)}>Next<ChevronRightIcon className="size-4" /></button>
              </div>
            </div>
          )}

          {/* ── SESSIONS ── */}
          {view === "sessions" && (
            <div className="space-y-4">
              <div className="flex gap-2 flex-wrap">
                <select className="select select-bordered select-sm" value={sessFilter} onChange={e => { setSessFilter(e.target.value); setSessPage(1); fetchSessions(); }}>
                  <option value="">All statuses</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                </select>
                <button onClick={fetchSessions} className="btn btn-sm btn-outline gap-1"><RefreshCwIcon className="size-3" />Refresh</button>
                <span className="ml-auto text-sm text-base-content/50 self-center">{sessTotal} total</span>
              </div>

              <div className="space-y-3">
                {sessions.length === 0 && (
                  <div className="text-center py-12 text-base-content/40">
                    <VideoIcon className="size-12 mx-auto mb-3 opacity-30" />
                    <p>No sessions found</p>
                  </div>
                )}
                {sessions.map(s => (
                  <div key={s._id} className={`card bg-base-100 shadow border ${s.status === "active" ? "border-success/30" : "border-base-300"} p-4`}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className={`badge badge-sm ${s.status === "active" ? "badge-success" : "badge-ghost"}`}>{s.status}</span>
                          {s.passwordEnabled  && <span className="badge badge-sm badge-warning gap-1"><LockIcon className="size-2.5" />Password</span>}
                          {s.e2eEnabled       && <span className="badge badge-sm badge-success gap-1">🔒 E2E</span>}
                          {s.waitingRoomEnabled && <span className="badge badge-sm badge-info gap-1">⏳ Waiting Room</span>}
                          <span className="badge badge-sm badge-outline">{s.language}</span>
                        </div>
                        <p className="font-bold truncate text-base">{s.problem}</p>
                        <div className="text-xs text-base-content/50 mt-1 flex items-center gap-3 flex-wrap">
                          <span className="flex items-center gap-1"><CrownIcon className="size-3 text-warning" />Host: <strong>{s.host?.name || "—"}</strong></span>
                          <span className="flex items-center gap-1"><UsersIcon className="size-3" />{1 + (s.participants?.length || 0)}/{s.maxParticipants}</span>
                          <span>{new Date(s.createdAt).toLocaleString()}</span>
                          {s.meetingCode && <code className="font-mono bg-base-200 px-1 rounded">{s.meetingCode}</code>}
                        </div>
                      </div>
                      {s.status === "active" && (
                        <button onClick={() => { setTermTarget(s._id); setTermReason(""); }} className="btn btn-error btn-sm gap-1 shrink-0">
                          <CircleXIcon className="size-4" />Terminate
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between">
                <button className="btn btn-sm btn-outline gap-1" disabled={sessPage <= 1} onClick={() => setSessPage(p => p - 1)}><ChevronLeftIcon className="size-4" />Prev</button>
                <span className="text-sm text-base-content/50">Page {sessPage} / {Math.max(1, Math.ceil(sessTotal / 20))}</span>
                <button className="btn btn-sm btn-outline gap-1" disabled={sessPage * 20 >= sessTotal} onClick={() => setSessPage(p => p + 1)}>Next<ChevronRightIcon className="size-4" /></button>
              </div>
            </div>
          )}

          {/* ── USERS ── */}
          {view === "users" && (
            <div className="space-y-4">
              <div className="flex gap-2 flex-wrap">
                <div className="relative max-w-xs">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-base-content/40" />
                  <input className="input input-bordered input-sm w-full pl-9" placeholder="Search name or email..."
                    value={searchQ} onChange={e => { setSearchQ(e.target.value); setUserPage(1); }}
                    onKeyDown={e => e.key === "Enter" && fetchUsers()} />
                </div>
                <select className="select select-bordered select-sm" value={roleFilter} onChange={e => { setRoleFilter(e.target.value); setUserPage(1); }}>
                  <option value="">All roles</option>
                  <option value="admin">Admin</option>
                  <option value="user">User</option>
                </select>
                <button onClick={fetchUsers} className="btn btn-sm btn-primary gap-1"><SearchIcon className="size-3" />Search</button>
                <span className="ml-auto text-sm text-base-content/50 self-center">{userTotal.toLocaleString()} users</span>
              </div>

              <div className="card bg-base-100 shadow overflow-x-auto">
                <table className="table table-compact w-full text-xs">
                  <thead>
                    <tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th>Last Active</th><th>Last Action</th><th>Sessions</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {users.length === 0
                      ? <tr><td colSpan={8} className="text-center py-8 text-base-content/40">No users found</td></tr>
                      : users.map(u => (
                          <UserRow
                            key={u._id} user={u} currentUser={user}
                            onRoleChange={handleRoleChange}
                            onStatusChange={handleStatusChange}
                            onDelete={handleDeleteUser}
                          />
                        ))
                    }
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between">
                <button className="btn btn-sm btn-outline gap-1" disabled={userPage <= 1} onClick={() => setUserPage(p => p - 1)}><ChevronLeftIcon className="size-4" />Prev</button>
                <span className="text-sm text-base-content/50">Page {userPage} / {Math.max(1, Math.ceil(userTotal / 20))}</span>
                <button className="btn btn-sm btn-outline gap-1" disabled={userPage * 20 >= userTotal} onClick={() => setUserPage(p => p + 1)}>Next<ChevronRightIcon className="size-4" /></button>
              </div>
            </div>
          )}

          {/* ── REPORTS ── */}
          {view === "reports" && (
            <div className="space-y-3">
              {/* Toolbar */}
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex rounded-xl overflow-hidden border border-base-300">
                  <button
                    onClick={() => { setShowResolvedReports(false); }}
                    className={`px-4 py-1.5 text-sm font-medium transition ${!showResolvedReports ? "bg-error text-white" : "bg-base-100 text-base-content/60 hover:bg-base-200"}`}
                  >
                    Open {!showResolvedReports && reportTotal > 0 && <span className="ml-1 bg-white/30 text-white rounded-full px-1.5 text-xs">{reportTotal}</span>}
                  </button>
                  <button
                    onClick={() => { setShowResolvedReports(true); }}
                    className={`px-4 py-1.5 text-sm font-medium transition ${showResolvedReports ? "bg-success text-white" : "bg-base-100 text-base-content/60 hover:bg-base-200"}`}
                  >
                    Resolved
                  </button>
                </div>
                <button onClick={fetchReports} className="btn btn-sm btn-ghost gap-1">
                  <RefreshCwIcon className="size-3" />Refresh
                </button>
                <span className="ml-auto text-sm text-base-content/50 self-center">{reportTotal} {showResolvedReports ? "resolved" : "open"} reports</span>
              </div>

              {reports.length === 0 && (
                <div className="text-center py-16 text-base-content/40">
                  {showResolvedReports
                    ? <><FlagIcon className="size-12 mx-auto mb-3 opacity-30" /><p>No resolved reports</p></>
                    : <><FlagIcon className="size-12 mx-auto mb-3 opacity-30 text-success" /><p className="text-success font-semibold">All reports resolved ✅</p><p className="text-xs mt-1">Great job keeping the platform safe</p></>
                  }
                </div>
              )}
              {reports.map(r => (
                <div key={r._id} className={`card bg-base-100 shadow border p-4 ${r.resolved ? "border-success/20 opacity-70" : "border-error/20"}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        {r.resolved
                          ? <span className="badge badge-success badge-sm gap-1"><CheckIcon className="size-3" />Resolved</span>
                          : <span className="badge badge-error badge-sm gap-1"><FlagIcon className="size-3" />Open</span>
                        }
                        {r.sessionId?.status && <span className={`badge badge-sm ${r.sessionId.status === "active" ? "badge-success" : "badge-ghost"}`}>{r.sessionId.status}</span>}
                        {r.userId && <span className="text-xs text-base-content/50">by {r.userId.name}</span>}
                      </div>
                      <p className="font-bold text-sm">Session: {r.sessionId?.problem || r.metadata?.problem || "—"}</p>
                      <p className="text-xs text-base-content/60 mt-1">Reason: <strong className="text-error">{r.metadata?.reason || "—"}</strong></p>
                      {r.metadata?.details && <p className="text-xs text-base-content/50 mt-1 italic">"{r.metadata.details}"</p>}
                      <p className="text-xs text-base-content/40 mt-2">{new Date(r.createdAt).toLocaleString()} · IP: {r.ip}</p>
                      {r.resolved && r.resolvedAt && (
                        <p className="text-xs text-success/70 mt-1">✓ Resolved {new Date(r.resolvedAt).toLocaleString()} by admin</p>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      {r.sessionId?.status === "active" && (
                        <button onClick={() => { setTermTarget(r.sessionId._id); setTermReason(r.metadata?.reason || "Reported content"); }}
                          className="btn btn-error btn-sm gap-1">
                          <CircleXIcon className="size-4" />Terminate
                        </button>
                      )}
                      {!r.resolved && (
                        <button onClick={() => handleResolveReport(r._id)}
                          className="btn btn-success btn-sm btn-outline gap-1">
                          <CheckIcon className="size-4" />Resolve
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── AI CONTENT SAFETY ── */}
          {view === "ai_safety" && (
            <div className="space-y-6">
              <div className="card bg-base-100 shadow p-5">
                <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
                  <ShieldAlertIcon className="size-5 text-error" />
                  Real-Time Content Monitoring
                </h3>
                <SessionMonitoringDashboard />
              </div>
              <div className="card bg-base-100 shadow p-5">
                <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
                  <FlagIcon className="size-5 text-warning" />
                  Moderation Reports & Violations
                </h3>
                <AIModerationPanel />
              </div>
            </div>
          )}

          {/* ── SUSPICIOUS / THREAT INTEL ── */}
          {view === "suspicious" && (
            <div className="space-y-6">
              <div className="grid lg:grid-cols-2 gap-6">
                {/* Suspicious IPs */}
                <div className="card bg-base-100 shadow p-5">
                  <h3 className="font-bold mb-4 flex items-center gap-2"><AlertTriangleIcon className="size-4 text-error" />Suspicious IPs (24h)</h3>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {suspicious.length === 0 && <p className="text-center text-base-content/40 py-8">No suspicious activity detected ✅</p>}
                    {suspicious.map((s, i) => (
                      <div key={i} className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${s.count >= 10 ? "bg-error/10 border border-error/30" : s.count >= 5 ? "bg-warning/10" : "bg-base-200"}`}>
                        <div>
                          <code className={`font-mono text-xs font-bold ${s.count >= 10 ? "text-error" : s.count >= 5 ? "text-warning" : "text-base-content"}`}>{s._id}</code>
                          <div className="text-xs text-base-content/50 mt-0.5">{s.country} · {s.actions?.join(", ") || "—"}</div>
                        </div>
                        <span className={`badge badge-sm font-bold ${s.count >= 10 ? "badge-error" : s.count >= 5 ? "badge-warning" : "badge-ghost"}`}>{s.count}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* By country */}
                <div className="card bg-base-100 shadow p-5">
                  <h3 className="font-bold mb-4 flex items-center gap-2"><GlobeIcon className="size-4 text-info" />Activity by Country (7d)</h3>
                  <div className="space-y-2">
                    {byCountry.length === 0 && <p className="text-center text-base-content/40 py-8">No geo data yet</p>}
                    {byCountry.slice(0, 10).map((c, i) => {
                      const max = byCountry[0]?.count || 1;
                      return (
                        <div key={i} className="flex items-center gap-3">
                          <span className="w-8 text-xs font-bold text-base-content/50">{c._id || "??"}</span>
                          <div className="flex-1 bg-base-200 rounded-full h-2">
                            <div className="bg-info h-2 rounded-full transition-all" style={{ width: `${(c.count / max) * 100}%` }} />
                          </div>
                          <span className="text-xs text-base-content/50 w-8 text-right">{c.count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Hourly activity */}
                {byHour.length > 0 && (
                  <div className="card bg-base-100 shadow p-5">
                    <h3 className="font-bold mb-4 flex items-center gap-2"><ClockIcon className="size-4 text-secondary" />Hourly Activity (Last 24h)</h3>
                    <BarChart data={byHour.map(h => ({ ...h, _id: `${h._id}h` }))} colorClass="bg-secondary" />
                  </div>
                )}

                {/* Action breakdown */}
                <div className="card bg-base-100 shadow p-5">
                  <h3 className="font-bold mb-4 flex items-center gap-2"><ChartColumnIcon className="size-4 text-primary" />Action Breakdown (7d)</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {breakdown.slice(0, 12).map((b, i) => (
                      <div key={i} className="bg-base-200 rounded-lg p-2 text-center">
                        <p className={`text-lg font-black ${ACTION_COLOR[b._id] || "text-base-content"}`}>{b.count}</p>
                        <p className="text-xs text-base-content/50">{b._id?.replace(/_/g," ")}</p>
                      </div>
                    ))}
                    {breakdown.length === 0 && <p className="col-span-2 text-center text-base-content/40 py-4">No data yet</p>}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ── Terminate Modal ── */}
      {termTarget && (
        <div className="modal modal-open">
          <div className="modal-box max-w-sm">
            <h3 className="font-bold text-lg text-error mb-2">⚠️ Terminate Session</h3>
            <p className="text-sm text-base-content/70 mb-4">This will immediately end the session and disconnect all participants.</p>
            <div className="form-control mb-4">
              <label className="label"><span className="label-text text-sm">Reason (optional)</span></label>
              <input className="input input-bordered input-sm" placeholder="e.g. Policy violation, admin action"
                value={termReason} onChange={e => setTermReason(e.target.value)} />
            </div>
            <div className="modal-action">
              <button className="btn btn-ghost btn-sm" onClick={() => setTermTarget(null)}>Cancel</button>
              <button className="btn btn-error btn-sm gap-1" onClick={() => terminateSession(termTarget)}>
                <CircleXIcon className="size-4" />Terminate Now
              </button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => setTermTarget(null)} />
        </div>
      )}
    </div>
  );
}
