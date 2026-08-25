/**
 * AIModerationPanel — v2
 *
 * Full-featured AI moderation panel for the admin dashboard.
 * - Real-time violation reports with content evidence
 * - Pending ban requests with one-click ban/dismiss
 * - Top offenders list
 * - Category & level breakdown charts
 * - Inline resolve / false-positive marking
 */

import { useState, useEffect, useCallback } from "react";
import {
  ShieldAlertIcon, BanIcon, AlertTriangleIcon, CheckCircleIcon,
  FlagIcon, UserIcon, RefreshCwIcon, FilterIcon,
  TrendingUpIcon, ChevronDownIcon,
  MicIcon, VideoIcon, MessageSquareIcon, ShieldCheckIcon,
  UserXIcon, ClockIcon,
} from "lucide-react";
import axiosInstance from "../lib/axios";
import toast from "react-hot-toast";
import { COVERED_LANGUAGES, TOTAL_TERM_COUNT } from "../lib/threatDictionary";

// ── Palette ───────────────────────────────────────────────────────────────────
const C = {
  bg:         "#0d1117",
  surface:    "#161b22",
  surfaceHov: "#1f2937",
  border:     "#30363d",
  text:       "#e6edf3",
  muted:      "#8b949e",
  blue:       "#58a6ff",
  green:      "#3fb950",
  red:        "#f85149",
  orange:     "#d29922",
  yellow:     "#e3b341",
  purple:     "#bc8cff",
};

const LEVEL_STYLE = {
  critical: { bg: "#f8514915", border: "#f85149", text: "#f85149", label: "CRITICAL" },
  blocked:  { bg: "#d2992215", border: "#d29922", text: "#d29922", label: "BLOCKED" },
  warn:     { bg: "#e3b34115", border: "#e3b341", text: "#e3b341", label: "WARNING" },
};

const CATEGORY_LABELS = {
  terrorism: "Terrorism", weapons: "Weapons", child_safety: "Child Safety",
  hate_speech: "Hate Speech", drug_trafficking: "Drug Trafficking",
  human_trafficking: "Human Trafficking", illegal_hacking: "Illegal Hacking",
  violence: "Violence", explicit: "Explicit Content", sexual_harassment: "Sexual Harassment",
  self_harm: "Self Harm", fraud: "Fraud", repeated_violations: "Repeated Violations", clean: "Clean",
};

const CONTEXT_ICONS = {
  chat_message: MessageSquareIcon, video_frame: VideoIcon,
  audio_transcription: MicIcon, user_kicked: UserXIcon,
  ban_request: BanIcon, general: ShieldAlertIcon,
};

const SOURCE_LABELS = {
  prefilter: "Pre-filter", dictionary: "Dictionary", ai: "AI Analysis",
  fallback: "Fallback", manual: "Manual",
};

// ── Small badge ───────────────────────────────────────────────────────────────
function Badge({ level }) {
  const s = LEVEL_STYLE[level] || LEVEL_STYLE.warn;
  return (
    <span style={{ background: s.bg, color: s.text, border: `1px solid ${s.border}`, borderRadius: 4, padding: "2px 7px", fontSize: 10, fontWeight: 700, letterSpacing: "0.06em" }}>
      {s.label}
    </span>
  );
}

// ── Stat tile ─────────────────────────────────────────────────────────────────
function StatTile({ icon: Icon, label, value, color, sub, onClick }) {
  return (
    <div onClick={onClick}
      style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: "18px 20px", flex: 1, minWidth: 130, cursor: onClick ? "pointer" : "default" }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <div style={{ width: 34, height: 34, borderRadius: 8, background: color + "20", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon size={16} style={{ color }} />
        </div>
        <span style={{ color: C.muted, fontSize: 12 }}>{label}</span>
      </div>
      <p style={{ color: C.text, fontSize: 26, fontWeight: 800, margin: 0, lineHeight: 1 }}>{value ?? "—"}</p>
      {sub && <p style={{ color: C.muted, fontSize: 11, marginTop: 4 }}>{sub}</p>}
    </div>
  );
}

// ── Category bar ──────────────────────────────────────────────────────────────
function CategoryBar({ data }) {
  if (!data?.length) return <p style={{ color: C.muted, fontSize: 12, textAlign: "center", padding: 12 }}>No violations yet</p>;
  const max = Math.max(...data.map(d => d.count), 1);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {data.slice(0, 8).map(({ _id, count }) => (
        <div key={_id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ color: C.muted, fontSize: 11, width: 140, flexShrink: 0, textAlign: "right" }}>{CATEGORY_LABELS[_id] || _id}</span>
          <div style={{ flex: 1, background: C.bg, borderRadius: 4, height: 8, overflow: "hidden" }}>
            <div style={{ width: `${(count / max) * 100}%`, height: "100%", background: C.red, borderRadius: 4, transition: "width 0.4s" }} />
          </div>
          <span style={{ color: C.text, fontSize: 11, fontWeight: 700, width: 30, textAlign: "right" }}>{count}</span>
        </div>
      ))}
    </div>
  );
}

// ── Ban Request Card ──────────────────────────────────────────────────────────
function BanCard({ ban, onExecute, onDismiss }) {
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState("");
  const [showDismiss, setShowDismiss] = useState(false);

  const handleBan = async () => {
    if (!window.confirm(`Permanently ban ${ban.kickedUserName || ban.userName}? This cannot be undone.`)) return;
    setLoading(true);
    try {
      await axiosInstance.post(`/moderation/bans/${ban._id}/execute`);
      toast.success(`User ${ban.kickedUserName || ban.userName} banned.`);
      onExecute(ban._id);
    } catch { toast.error("Failed to execute ban"); }
    finally { setLoading(false); }
  };

  const handleDismiss = async () => {
    setLoading(true);
    try {
      await axiosInstance.post(`/moderation/bans/${ban._id}/dismiss`, { note });
      toast.success("Ban request dismissed.");
      onDismiss(ban._id);
    } catch { toast.error("Failed to dismiss ban"); }
    finally { setLoading(false); }
  };

  return (
    <div style={{ background: C.surface, border: `2px solid ${C.red}40`, borderRadius: 12, padding: 16, marginBottom: 10 }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        <div style={{ width: 40, height: 40, borderRadius: "50%", background: C.red + "20", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <UserXIcon size={18} style={{ color: C.red }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
            <span style={{ color: C.text, fontWeight: 700, fontSize: 14 }}>{ban.kickedUserName || ban.userName || "Unknown"}</span>
            <span style={{ color: C.muted, fontSize: 11, fontFamily: "monospace" }}>{(ban.kickedClerkId || ban.clerkId)?.slice(0, 20)}</span>
            <span style={{ background: C.red + "20", color: C.red, border: `1px solid ${C.red}40`, borderRadius: 4, padding: "1px 8px", fontSize: 10, fontWeight: 700 }}>
              AUTO-KICK
            </span>
          </div>
          <p style={{ color: C.muted, fontSize: 12, marginBottom: 8, lineHeight: 1.5 }}>{ban.reason?.slice(0, 200)}</p>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
            <ClockIcon size={11} style={{ color: C.muted }} />
            <span style={{ color: C.muted, fontSize: 11 }}>{new Date(ban.createdAt).toLocaleString()}</span>
            {ban.violationCount && (
              <span style={{ color: C.orange, fontSize: 11, fontWeight: 600 }}>· {ban.violationCount} violations</span>
            )}
          </div>

          {showDismiss ? (
            <div>
              <input
                placeholder="Reason for dismissal..."
                value={note} onChange={e => setNote(e.target.value)}
                style={{ width: "100%", background: C.bg, color: C.text, border: `1px solid ${C.border}`, borderRadius: 6, padding: "6px 10px", fontSize: 12, marginBottom: 8, boxSizing: "border-box" }}
              />
              <div style={{ display: "flex", gap: 6 }}>
                <button onClick={() => setShowDismiss(false)} style={{ padding: "6px 12px", borderRadius: 6, background: C.surfaceHov, color: C.muted, border: "none", cursor: "pointer", fontSize: 12 }}>Cancel</button>
                <button onClick={handleDismiss} disabled={loading} style={{ padding: "6px 14px", borderRadius: 6, background: C.orange, color: "#000", border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600 }}>
                  Dismiss (False Positive)
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={handleBan} disabled={loading}
                style={{ flex: 1, padding: "8px 0", borderRadius: 8, background: C.red, color: "#fff", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                <BanIcon size={14} />{loading ? "Banning..." : "Ban This User"}
              </button>
              <button onClick={() => setShowDismiss(true)} disabled={loading}
                style={{ padding: "8px 16px", borderRadius: 8, background: C.surfaceHov, color: C.muted, border: `1px solid ${C.border}`, cursor: "pointer", fontSize: 13 }}>
                Dismiss
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Report Row ────────────────────────────────────────────────────────────────
function ReportRow({ report, onResolve }) {
  const [expanded, setExpanded] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [note, setNote] = useState("");
  const [isFP, setIsFP] = useState(false);
  const CtxIcon = CONTEXT_ICONS[report.context] || ShieldAlertIcon;

  const handleResolve = async () => {
    setResolving(true);
    try {
      await axiosInstance.patch(`/moderation/reports/${report._id}`, { note, falsePositive: isFP });
      toast.success(isFP ? "Marked as false positive." : "Report resolved.");
      onResolve(report._id);
    } catch { toast.error("Failed to resolve report."); }
    finally { setResolving(false); }
  };

  const s = LEVEL_STYLE[report.threatLevel] || LEVEL_STYLE.warn;

  return (
    <div style={{ background: report.resolved ? C.surface + "80" : C.surface, border: `1px solid ${report.resolved ? C.border : s.border + "60"}`, borderRadius: 10, marginBottom: 8, overflow: "hidden" }}>
      <div onClick={() => setExpanded(e => !e)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", cursor: "pointer" }}>
        <Badge level={report.threatLevel} />
        <div style={{ width: 26, height: 26, borderRadius: 6, background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <CtxIcon size={12} style={{ color: C.muted }} />
        </div>
        <span style={{ color: C.muted, fontSize: 11, background: C.bg, borderRadius: 4, padding: "2px 7px", flexShrink: 0 }}>
          {CATEGORY_LABELS[report.category] || report.category}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ color: C.text, fontSize: 12, fontWeight: 600, marginBottom: 1, display: "flex", alignItems: "center", gap: 6 }}>
            {report.userName || report.clerkId?.slice(0, 14) || "Unknown"}
            {report.autoReported && <span style={{ color: C.red, fontSize: 10, fontWeight: 700 }}>● AUTO</span>}
            {report.context === "user_kicked" && <span style={{ color: C.orange, fontSize: 10 }}>KICKED</span>}
          </p>
          <p style={{ color: C.muted, fontSize: 10 }}>
            {new Date(report.createdAt).toLocaleString()} · {SOURCE_LABELS[report.detectedBy] || report.detectedBy}
            {report.aiConfidence ? ` · ${Math.round(report.aiConfidence * 100)}% conf` : ""}
          </p>
        </div>
        {report.resolved
          ? <CheckCircleIcon size={14} style={{ color: C.green, flexShrink: 0 }} />
          : <ChevronDownIcon size={14} style={{ color: C.muted, transform: expanded ? "rotate(180deg)" : "none", transition: "transform 0.2s", flexShrink: 0 }} />
        }
      </div>

      {expanded && (
        <div style={{ padding: "0 14px 14px", borderTop: `1px solid ${C.border}` }}>
          {report.contentPreview && (
            <div style={{ background: C.bg, border: `1px solid ${s.border}40`, borderRadius: 8, padding: "8px 12px", margin: "10px 0" }}>
              <p style={{ color: C.muted, fontSize: 10, marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.08em" }}>Content Evidence</p>
              <p style={{ color: C.text, fontSize: 12, fontStyle: "italic", wordBreak: "break-word" }}>"{report.contentPreview}"</p>
            </div>
          )}
          {report.reason && <p style={{ color: C.muted, fontSize: 12, marginBottom: 8, lineHeight: 1.5 }}>{report.reason}</p>}
          {report.sessionId && (
            <p style={{ color: C.muted, fontSize: 11, marginBottom: 8 }}>
              Session: <span style={{ color: C.blue }}>{report.sessionId.problem || report.sessionId._id}</span>
            </p>
          )}
          {!report.resolved && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: `1px solid ${C.border}` }}>
              <textarea placeholder="Resolution note (optional)" value={note} onChange={e => setNote(e.target.value)}
                style={{ width: "100%", background: C.bg, color: C.text, border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 10px", fontSize: 12, resize: "none", height: 52, marginBottom: 8, boxSizing: "border-box" }} />
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 4, color: C.muted, fontSize: 12, cursor: "pointer" }}>
                  <input type="checkbox" checked={isFP} onChange={e => setIsFP(e.target.checked)} style={{ accentColor: C.yellow }} />
                  False positive
                </label>
                <div style={{ flex: 1 }} />
                <button onClick={handleResolve} disabled={resolving}
                  style={{ padding: "6px 16px", borderRadius: 6, background: isFP ? C.orange : C.green, color: "#000", border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700, opacity: resolving ? 0.6 : 1 }}>
                  {resolving ? "Saving..." : isFP ? "Mark False Positive" : "Resolve"}
                </button>
              </div>
            </div>
          )}
          {report.resolved && (
            <div style={{ marginTop: 8, padding: "6px 10px", background: C.green + "10", border: `1px solid ${C.green}40`, borderRadius: 6 }}>
              <p style={{ color: C.green, fontSize: 11 }}>
                ✓ Resolved {report.resolvedAt ? `on ${new Date(report.resolvedAt).toLocaleDateString()}` : ""}
                {report.falsePositive ? " · False positive" : ""}
                {report.resolvedNote ? ` · "${report.resolvedNote}"` : ""}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────
export function AIModerationPanel() {
  const [tab, setTab]         = useState("reports");
  const [stats, setStats]     = useState(null);
  const [reports, setReports] = useState([]);
  const [bans, setBans]       = useState([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter]   = useState({ threatLevel: "", category: "", resolved: "false", page: 1 });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, reportsRes, bansRes] = await Promise.all([
        axiosInstance.get("/moderation/stats"),
        axiosInstance.get("/moderation/reports", { params: { ...filter, limit: 30 } }),
        axiosInstance.get("/moderation/bans/pending"),
      ]);
      setStats(statsRes.data);
      setReports(reportsRes.data.reports || []);
      setTotal(reportsRes.data.total || 0);
      setBans(bansRes.data.bans || []);
    } catch (err) {
      if (err?.response?.status === 403) {
        toast.error("Admin access required to view moderation data.");
      } else {
        toast.error("Failed to load moderation data.");
      }
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleResolve = id => setReports(p => p.map(r => r._id === id ? { ...r, resolved: true } : r));
  const handleBanExecuted = id => setBans(p => p.filter(b => b._id !== id));
  const handleBanDismissed = id => setBans(p => p.filter(b => b._id !== id));

  const pendingBansCount = bans.filter(b => !b.banExecuted && !b.resolved).length;

  // ── Dictionary info strip
  const DictInfo = () => (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 16px", background: C.blue + "10", border: `1px solid ${C.blue}30`, borderRadius: 10, marginBottom: 20, flexWrap: "wrap" }}>
      <ShieldCheckIcon size={16} style={{ color: C.blue }} />
      <span style={{ color: C.muted, fontSize: 12 }}>
        <strong style={{ color: C.blue }}>{TOTAL_TERM_COUNT}+</strong> threat terms across{" "}
        <strong style={{ color: C.blue }}>{COVERED_LANGUAGES.length}</strong> languages:
        {" "}{COVERED_LANGUAGES.join(", ")}
      </span>
      <span style={{ marginLeft: "auto", color: C.green, fontSize: 11, fontWeight: 600 }}>● Dictionary Active</span>
    </div>
  );

  return (
    <div style={{ color: C.text, fontFamily: "system-ui, sans-serif" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: C.red + "20", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <ShieldAlertIcon size={20} style={{ color: C.red }} />
          </div>
          <div>
            <h2 style={{ fontWeight: 800, fontSize: 20, margin: 0 }}>AI Content Safety</h2>
            <p style={{ color: C.muted, fontSize: 12, margin: 0 }}>Multilingual threat detection · Auto-kick · Admin ban review</p>
          </div>
        </div>
        <button onClick={loadData} style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, color: C.text, cursor: "pointer", fontSize: 13 }}>
          <RefreshCwIcon size={13} />Refresh
        </button>
      </div>

      <DictInfo />

      {/* Stats */}
      {stats && (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 20 }}>
          <StatTile icon={BanIcon}          label="Critical (24h)"  value={stats.critical24h}  color={C.red}    sub="Auto-reported" />
          <StatTile icon={ShieldAlertIcon}  label="Blocked (24h)"   value={stats.blocked24h}   color={C.orange} />
          <StatTile icon={AlertTriangleIcon}label="Unresolved"      value={stats.unresolved}   color={C.yellow} sub="Needs review" />
          <StatTile icon={UserXIcon}        label="Pending Bans"    value={pendingBansCount}   color={C.red}    sub="Awaiting action" />
          <StatTile icon={FlagIcon}         label="Total Reports"   value={stats.total}        color={C.blue}   />
        </div>
      )}

      {/* Sub-tabs */}
      <div style={{ display: "flex", gap: 4, marginBottom: 18, borderBottom: `1px solid ${C.border}`, paddingBottom: 0 }}>
        {[
          { id: "reports", label: "Violation Reports", count: total },
          { id: "bans",    label: "Ban Requests",      count: pendingBansCount, alert: pendingBansCount > 0 },
          { id: "stats",   label: "Analytics" },
        ].map(({ id, label, count, alert }) => (
          <button key={id} onClick={() => setTab(id)}
            style={{ padding: "8px 16px", border: "none", borderBottom: tab === id ? `2px solid ${alert ? C.red : C.blue}` : "2px solid transparent", background: "none", color: tab === id ? (alert ? C.red : C.blue) : C.muted, cursor: "pointer", fontSize: 13, fontWeight: tab === id ? 700 : 400, display: "flex", alignItems: "center", gap: 6 }}>
            {label}
            {count > 0 && (
              <span style={{ background: alert ? C.red : C.blue, color: "#fff", borderRadius: 20, padding: "1px 7px", fontSize: 10, fontWeight: 700 }}>{count}</span>
            )}
          </button>
        ))}
      </div>

      {/* ── REPORTS TAB ── */}
      {tab === "reports" && (
        <>
          <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap", alignItems: "center" }}>
            <FilterIcon size={13} style={{ color: C.muted }} />
            {[
              { value: filter.threatLevel, key: "threatLevel", options: [["", "All Levels"], ["critical", "Critical"], ["blocked", "Blocked"], ["warn", "Warning"]] },
              { value: filter.category, key: "category", options: [["", "All Categories"], ...Object.entries(CATEGORY_LABELS).filter(([k]) => k !== "clean")] },
              { value: filter.resolved, key: "resolved", options: [["false", "Unresolved"], ["true", "Resolved"], ["", "All"]] },
            ].map(({ value, key, options }) => (
              <select key={key} value={value} onChange={e => setFilter(f => ({ ...f, [key]: e.target.value, page: 1 }))}
                style={{ background: C.surface, color: C.text, border: `1px solid ${C.border}`, borderRadius: 6, padding: "5px 10px", fontSize: 12 }}>
                {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            ))}
            <span style={{ color: C.muted, fontSize: 12 }}>{total} report{total !== 1 ? "s" : ""}</span>
          </div>

          {loading ? (
            <div style={{ textAlign: "center", padding: 50, color: C.muted }}>
              <ShieldAlertIcon size={28} style={{ margin: "0 auto 10px", display: "block", opacity: 0.4 }} />
              Loading reports...
            </div>
          ) : reports.length === 0 ? (
            <div style={{ textAlign: "center", padding: 50, color: C.muted }}>
              <CheckCircleIcon size={28} style={{ margin: "0 auto 10px", display: "block", color: C.green }} />
              No reports found.
            </div>
          ) : (
            <div>
              {reports.map(r => <ReportRow key={r._id} report={r} onResolve={handleResolve} />)}
              {total > reports.length && (
                <button onClick={() => setFilter(f => ({ ...f, page: f.page + 1 }))}
                  style={{ width: "100%", padding: 10, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, color: C.muted, cursor: "pointer", fontSize: 13, marginTop: 8 }}>
                  Load more ({total - reports.length} remaining)
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* ── BAN REQUESTS TAB ── */}
      {tab === "bans" && (
        <>
          {pendingBansCount === 0 ? (
            <div style={{ textAlign: "center", padding: 50, color: C.muted }}>
              <CheckCircleIcon size={28} style={{ margin: "0 auto 10px", display: "block", color: C.green }} />
              No pending ban requests.
            </div>
          ) : (
            <div>
              <div style={{ padding: "8px 14px", background: C.red + "10", border: `1px solid ${C.red}30`, borderRadius: 8, marginBottom: 16, fontSize: 12, color: C.muted }}>
                <strong style={{ color: C.red }}>⚠ {pendingBansCount} pending ban request{pendingBansCount !== 1 ? "s" : ""}</strong>
                {" "}— These users were auto-kicked from sessions for repeated violations. Review and ban or dismiss.
              </div>
              {bans.filter(b => !b.banExecuted && !b.resolved).map(ban => (
                <BanCard key={ban._id} ban={ban} onExecute={handleBanExecuted} onDismiss={handleBanDismissed} />
              ))}
            </div>
          )}
        </>
      )}

      {/* ── ANALYTICS TAB ── */}
      {tab === "stats" && stats && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 18 }}>
            <p style={{ color: C.muted, fontSize: 12, marginBottom: 14, display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
              <TrendingUpIcon size={13} />Top Violation Categories
            </p>
            <CategoryBar data={stats.byCategory} />
          </div>

          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 18 }}>
            <p style={{ color: C.muted, fontSize: 12, marginBottom: 14, fontWeight: 600 }}>Level Distribution</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {(stats.byLevel || []).map(({ _id, count }) => {
                const s = LEVEL_STYLE[_id] || {};
                return (
                  <div key={_id} style={{ background: s.bg || C.bg, border: `1px solid ${s.border || C.border}40`, borderRadius: 10, padding: "12px 18px", flex: 1, minWidth: 100, textAlign: "center" }}>
                    <p style={{ color: s.text || C.muted, fontSize: 20, fontWeight: 800, margin: 0 }}>{count}</p>
                    <p style={{ color: C.muted, fontSize: 11, marginTop: 4, textTransform: "uppercase" }}>{_id}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {stats.topOffenders?.length > 0 && (
            <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 18 }}>
              <p style={{ color: C.muted, fontSize: 12, marginBottom: 14, fontWeight: 600 }}>Top Offenders (7 days)</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {stats.topOffenders.map((u, i) => (
                  <div key={u._id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", background: C.bg, borderRadius: 8 }}>
                    <span style={{ color: C.muted, fontSize: 12, width: 20, textAlign: "center", fontWeight: 700 }}>#{i + 1}</span>
                    <div style={{ width: 30, height: 30, borderRadius: "50%", background: C.red + "20", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <UserIcon size={14} style={{ color: C.red }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ color: C.text, fontSize: 12, fontWeight: 600, margin: 0 }}>{u.userName || "Unknown"}</p>
                      <p style={{ color: C.muted, fontSize: 10, margin: 0, fontFamily: "monospace" }}>{u._id?.slice(0, 18)}</p>
                    </div>
                    <Badge level={u.latestLevel || "warn"} />
                    <span style={{ color: C.red, fontWeight: 700, fontSize: 13 }}>{u.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AIModerationPanel;
