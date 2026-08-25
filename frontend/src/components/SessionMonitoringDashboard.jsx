/**
 * Session Monitoring Dashboard
 *
 * Admin panel showing real-time AI content scanning activity across
 * all active sessions. Displays video/audio violations, scanning
 * statistics, and threat analysis.
 *
 * BUGS FIXED:
 * - Double `.data` unwrap: sessionApi methods already return res.data,
 *   so `statsRes.data` was undefined — now uses `statsRes` directly.
 * - fetchData wrapped in useCallback to avoid stale closure / infinite
 *   re-render loop from useEffect dependency.
 * - Auto-refresh interval properly cleaned up on unmount.
 */

import { useState, useEffect, useCallback } from "react";
import {
  ShieldCheckIcon, VideoIcon, MicIcon, AlertTriangleIcon,
  ActivityIcon, EyeIcon, ClockIcon,
  FilterIcon, RefreshCwIcon,
  XCircleIcon, CheckCircleIcon,
} from "lucide-react";
import { sessionApi } from "../api/sessions";
import toast from "react-hot-toast";

const COLORS = {
  safe:     { bg: "#34a85320", border: "#34a853", text: "#34a853" },
  warn:     { bg: "#fbbc0420", border: "#fbbc04", text: "#fbbc04" },
  blocked:  { bg: "#f57c0020", border: "#f57c00", text: "#f57c00" },
  critical: { bg: "#ea433520", border: "#ea4335", text: "#ea4335" },
  info:     { bg: "#1a73e820", border: "#1a73e8", text: "#1a73e8" },
};

const CONTEXT_LABELS = {
  chat_message:        "Chat Message",
  video_frame:         "Video Frame",
  audio_transcription: "Audio",
  session_name:        "Session Name",
  code:                "Code",
  general:             "General",
};

const CATEGORY_LABELS = {
  terrorism:          "Terrorism",
  weapons:            "Weapons",
  child_safety:       "Child Safety",
  hate_speech:        "Hate Speech",
  drug_trafficking:   "Drug Trafficking",
  human_trafficking:  "Human Trafficking",
  illegal_hacking:    "Hacking",
  violence:           "Violence",
  explicit:           "Explicit Content",
  fraud:              "Fraud",
  nudity:             "Nudity",
  sexual_content:     "Sexual Content",
  drugs:              "Drugs",
  hate_symbols:       "Hate Symbols",
  terrorist_symbols:  "Terrorist Symbols",
  self_harm:          "Self Harm",
  child_exploitation: "Child Exploitation",
  violence_planning:  "Violence Planning",
  sexual_harassment:  "Sexual Harassment",
  weapons_discussion: "Weapons Discussion",
  illegal_activity:   "Illegal Activity",
  clean:              "Clean",
};

export function SessionMonitoringDashboard() {
  const [stats, setStats]                   = useState(null);
  const [recentViolations, setRecentViolations] = useState([]);
  const [loading, setLoading]               = useState(true);
  const [filter, setFilter]                 = useState("all"); // all | video | audio | chat
  const [autoRefresh, setAutoRefresh]       = useState(true);

  // BUG FIX: Wrapped in useCallback so the useEffect dependency is stable.
  // Previously fetchData was re-created on every render, causing the effect
  // to run continuously and the setInterval to be recreated in a tight loop.
  const fetchData = useCallback(async () => {
    try {
      const contextParam =
        filter === "video" ? "video_frame" :
        filter === "audio" ? "audio_transcription" :
        filter === "chat"  ? "chat_message" :
        undefined;

      // BUG FIX: sessionApi methods return res.data directly (no .data wrapper).
      // Previously `statsRes.data` and `violationsRes.data.reports` were both
      // undefined because the extra .data was already stripped by axiosInstance.
      const [statsRes, violationsRes] = await Promise.all([
        sessionApi.getModerationStats(),
        sessionApi.getModerationReports({
          page: 1,
          limit: 20,
          ...(contextParam ? { context: contextParam } : {}),
        }),
      ]);

      setStats(statsRes);                              // ✅ was statsRes.data
      setRecentViolations(violationsRes.reports || []); // ✅ was violationsRes.data.reports
      setLoading(false);
    } catch (error) {
      console.error("Failed to fetch monitoring data:", error);
      toast.error("Failed to load monitoring data");
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    fetchData();

    if (autoRefresh) {
      const interval = setInterval(fetchData, 30_000);
      return () => clearInterval(interval); // ✅ always cleaned up
    }
  }, [fetchData, autoRefresh]);

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 400 }}>
        <RefreshCwIcon className="animate-spin" size={24} style={{ color: "#9aa0a6" }} />
      </div>
    );
  }

  const videoViolations = stats?.byCategory?.filter(c =>
    ["nudity", "sexual_content", "violence", "weapons", "drugs", "hate_symbols",
     "terrorist_symbols", "self_harm", "child_exploitation"].includes(c._id)
  ).reduce((sum, c) => sum + c.count, 0) || 0;

  const audioViolations = stats?.byCategory?.filter(c =>
    ["terrorism", "violence_planning", "hate_speech", "sexual_harassment",
     "drug_trafficking", "weapons_discussion", "child_exploitation",
     "human_trafficking", "illegal_activity"].includes(c._id)
  ).reduce((sum, c) => sum + c.count, 0) || 0;

  return (
    <div style={{ background: "#2d2e30", border: "1px solid #3c4043", borderRadius: 12, padding: 20 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <ShieldCheckIcon size={24} style={{ color: COLORS.info.text }} />
          <div>
            <h2 style={{ color: "#e8eaed", fontSize: 18, fontWeight: 700, margin: 0 }}>AI Content Monitoring</h2>
            <p style={{ color: "#9aa0a6", fontSize: 12, margin: 0 }}>Real-time scanning of video, audio, and chat</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={() => setAutoRefresh(p => !p)}
            style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "6px 12px",
              background: autoRefresh ? COLORS.info.bg : "#202124",
              border: `1px solid ${autoRefresh ? COLORS.info.border : "#3c4043"}`,
              borderRadius: 6, color: autoRefresh ? COLORS.info.text : "#9aa0a6",
              fontSize: 12, fontWeight: 600, cursor: "pointer",
            }}
          >
            <ActivityIcon size={12} />
            {autoRefresh ? "Auto-refresh ON" : "Auto-refresh OFF"}
          </button>
          <button
            onClick={fetchData}
            style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "6px 12px",
              background: "#202124", border: "1px solid #3c4043",
              borderRadius: 6, color: "#e8eaed", fontSize: 12, fontWeight: 600, cursor: "pointer",
            }}
          >
            <RefreshCwIcon size={12} />Refresh
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 20 }}>
        <StatCard icon={AlertTriangleIcon} label="Total Violations" value={stats?.total || 0}
          color={COLORS.warn.text} sub={stats?.critical24h > 0 ? `${stats.critical24h} critical in 24h` : "No criticals in 24h"} />
        <StatCard icon={VideoIcon} label="Video Violations" value={videoViolations}
          color={COLORS.blocked.text} sub="From video frame scans" />
        <StatCard icon={MicIcon} label="Audio Violations" value={audioViolations}
          color={COLORS.blocked.text} sub="From audio transcription" />
        <StatCard icon={XCircleIcon} label="Unresolved" value={stats?.unresolved || 0}
          color={COLORS.critical.text} sub="Awaiting review" />
      </div>

      {/* Filters */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        {[
          { id: "all",   label: "All",   Icon: FilterIcon },
          { id: "video", label: "Video", Icon: VideoIcon  },
          { id: "audio", label: "Audio", Icon: MicIcon    },
          { id: "chat",  label: "Chat",  Icon: null       },
        ].map(({ id, label, Icon }) => (
          <button key={id} onClick={() => setFilter(id)}
            style={{
              display: "flex", alignItems: "center", gap: 5,
              padding: "6px 12px",
              background: filter === id ? COLORS.info.bg : "#202124",
              border: `1px solid ${filter === id ? COLORS.info.border : "#3c4043"}`,
              borderRadius: 6,
              color: filter === id ? COLORS.info.text : "#9aa0a6",
              fontSize: 12, fontWeight: 600, cursor: "pointer",
            }}
          >
            {Icon && <Icon size={11} />}{label}
          </button>
        ))}
      </div>

      {/* Recent Violations */}
      <div>
        <h3 style={{ color: "#e8eaed", fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Recent Violations</h3>
        <div style={{ background: "#202124", border: "1px solid #3c4043", borderRadius: 8, overflow: "hidden" }}>
          {recentViolations.length === 0 ? (
            <div style={{ padding: 40, textAlign: "center", color: "#9aa0a6", fontSize: 12 }}>
              <CheckCircleIcon size={24} style={{ marginBottom: 8, opacity: 0.5, display: "block", margin: "0 auto 8px" }} />
              <p>No violations detected{filter !== "all" ? ` for ${filter} scans` : ""}</p>
            </div>
          ) : (
            <div style={{ maxHeight: 400, overflowY: "auto" }}>
              {recentViolations.map((violation, idx) => (
                <ViolationRow key={violation._id || idx} violation={violation} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Info footer */}
      <div style={{
        marginTop: 16, padding: 12,
        background: COLORS.info.bg, border: `1px solid ${COLORS.info.border}`,
        borderRadius: 6, fontSize: 11, color: "#9aa0a6",
        display: "flex", alignItems: "start", gap: 8,
      }}>
        <EyeIcon size={14} style={{ color: COLORS.info.text, flexShrink: 0, marginTop: 1 }} />
        <div>
          <strong style={{ color: COLORS.info.text }}>AI Content Scanning:</strong> All active sessions
          are monitored in real-time. Video frames are analyzed every 15 seconds, and audio is
          continuously transcribed and analyzed for threats. Critical violations are automatically reported.
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color, sub }) {
  return (
    <div style={{ background: "#202124", border: "1px solid #3c4043", borderRadius: 8, padding: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <div style={{ width: 32, height: 32, borderRadius: 6, background: color + "20", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon size={14} style={{ color }} />
        </div>
        <span style={{ color: "#9aa0a6", fontSize: 11 }}>{label}</span>
      </div>
      <p style={{ color: "#e8eaed", fontSize: 24, fontWeight: 700, lineHeight: 1, margin: 0 }}>{value}</p>
      {sub && <p style={{ color: "#9aa0a6", fontSize: 10, marginTop: 4, margin: "4px 0 0" }}>{sub}</p>}
    </div>
  );
}

function ViolationRow({ violation }) {
  const getColor = (level) => {
    if (level === "critical") return COLORS.critical;
    if (level === "blocked")  return COLORS.blocked;
    return COLORS.warn;
  };
  const color   = getColor(violation.threatLevel);
  const timeAgo = getTimeAgo(new Date(violation.createdAt));

  return (
    <div style={{ padding: 12, borderBottom: "1px solid #3c4043", display: "flex", alignItems: "start", gap: 10 }}>
      <div style={{ width: 8, height: 8, borderRadius: "50%", background: color.text, marginTop: 6, flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4, flexWrap: "wrap" }}>
          <span style={{ background: color.bg, color: color.text, border: `1px solid ${color.border}`, borderRadius: 4, padding: "2px 6px", fontSize: 9, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            {violation.threatLevel}
          </span>
          <span style={{ background: "#3c4043", color: "#9aa0a6", borderRadius: 4, padding: "2px 6px", fontSize: 9, fontWeight: 600 }}>
            {CONTEXT_LABELS[violation.context] || violation.context}
          </span>
          {violation.autoReported && (
            <span style={{ background: COLORS.critical.bg, color: COLORS.critical.text, border: `1px solid ${COLORS.critical.border}`, borderRadius: 4, padding: "2px 6px", fontSize: 9, fontWeight: 600 }}>
              AUTO-REPORTED
            </span>
          )}
        </div>
        <div style={{ color: "#e8eaed", fontSize: 12, fontWeight: 600, marginBottom: 2 }}>
          {CATEGORY_LABELS[violation.category] || violation.category}
        </div>
        <div style={{ color: "#9aa0a6", fontSize: 11, marginBottom: 4 }}>
          User: <strong style={{ color: "#e8eaed" }}>{violation.userName || "Unknown"}</strong>
          {violation.sessionId?.problem && <span> • Session: {violation.sessionId.problem}</span>}
        </div>
        {violation.reason && (
          <div style={{ color: "#9aa0a6", fontSize: 10, fontStyle: "italic", marginBottom: 4 }}>"{violation.reason}"</div>
        )}
        {violation.contentPreview && (
          <div style={{ background: "#161b22", border: "1px solid #30363d", borderRadius: 4, padding: "4px 6px", fontSize: 10, color: "#9aa0a6", fontFamily: "monospace", marginBottom: 4, maxHeight: 60, overflow: "hidden" }}>
            {violation.contentPreview}
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 10, color: "#9aa0a6" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <ClockIcon size={9} />{timeAgo}
          </div>
          {violation.aiConfidence && <div>Confidence: {(violation.aiConfidence * 100).toFixed(0)}%</div>}
          <div>Source: {violation.detectedBy}</div>
          {violation.resolved && (
            <div style={{ color: COLORS.safe.text, fontWeight: 600 }}>
              <CheckCircleIcon size={9} style={{ display: "inline", marginRight: 2 }} />Resolved
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function getTimeAgo(date) {
  const seconds = Math.floor((new Date() - date) / 1000);
  if (seconds < 60)   return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export default SessionMonitoringDashboard;
