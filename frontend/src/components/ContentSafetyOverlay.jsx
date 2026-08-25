/**
 * ContentSafetyOverlay
 *
 * Displays real-time safety alerts when the AI content analyzer detects threats.
 * Shows threat level, category, user info, and auto-report status.
 */

import { useEffect } from "react";
import { ShieldAlertIcon, XIcon, AlertTriangleIcon, BanIcon, FlagIcon } from "lucide-react";
import { THREAT_LEVEL, THREAT_CATEGORY } from "../lib/aiContentAnalyzer";

const LEVEL_CONFIG = {
  [THREAT_LEVEL.CRITICAL]: {
    icon: BanIcon,
    bg: "#1a0505",
    border: "#ea4335",
    accent: "#ea4335",
    badge: "#ea4335",
    label: "CRITICAL THREAT",
    badgeBg: "#ea433520",
  },
  [THREAT_LEVEL.BLOCKED]: {
    icon: ShieldAlertIcon,
    bg: "#1a0e05",
    border: "#f57c00",
    accent: "#f57c00",
    badge: "#f57c00",
    label: "BLOCKED",
    badgeBg: "#f57c0020",
  },
  [THREAT_LEVEL.WARN]: {
    icon: AlertTriangleIcon,
    bg: "#1a1a05",
    border: "#fbbc04",
    accent: "#fbbc04",
    badge: "#fbbc04",
    label: "WARNING",
    badgeBg: "#fbbc0420",
  },
};

const CATEGORY_LABELS = {
  [THREAT_CATEGORY.TERRORISM]:        "Terrorism / Extremism",
  [THREAT_CATEGORY.WEAPONS]:          "Weapons / Attack Planning",
  [THREAT_CATEGORY.CHILD_SAFETY]:     "Child Safety Violation",
  [THREAT_CATEGORY.HATE_SPEECH]:      "Hate Speech",
  [THREAT_CATEGORY.DRUG_TRAFFICKING]: "Drug Trafficking",
  [THREAT_CATEGORY.HUMAN_TRAFFICKING]:"Human Trafficking",
  [THREAT_CATEGORY.ILLEGAL_HACKING]:  "Illegal Hacking Activity",
  [THREAT_CATEGORY.VIOLENCE]:         "Violence Threat",
  [THREAT_CATEGORY.EXPLICIT]:         "Explicit Content",
  [THREAT_CATEGORY.FRAUD]:            "Fraud / Identity Theft",
};

// ── Toast-style alert (auto-dismisses) ───────────────────────────────────────
function ThreatToast({ alert, onDismiss }) {
  const config = LEVEL_CONFIG[alert.level] || LEVEL_CONFIG[THREAT_LEVEL.WARN];
  const Icon = config.icon;

  useEffect(() => {
    const timer = setTimeout(onDismiss, alert.level === THREAT_LEVEL.CRITICAL ? 12000 : 6000);
    return () => clearTimeout(timer);
  }, [alert.level, onDismiss]);

  return (
    <div
      style={{
        background: config.bg,
        border: `1px solid ${config.border}`,
        borderLeft: `4px solid ${config.border}`,
        borderRadius: 12,
        padding: "14px 16px",
        marginBottom: 8,
        maxWidth: 380,
        boxShadow: `0 4px 20px ${config.border}30`,
        animation: "slideInRight 0.3s ease",
        position: "relative",
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <div style={{ width: 28, height: 28, borderRadius: "50%", background: config.badgeBg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Icon size={15} style={{ color: config.accent }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ color: config.accent, fontWeight: 700, fontSize: 11, letterSpacing: "0.05em" }}>{config.label}</span>
            <span style={{ background: config.badgeBg, color: config.badge, fontSize: 10, padding: "1px 6px", borderRadius: 4, fontWeight: 600 }}>
              {CATEGORY_LABELS[alert.category] || alert.category}
            </span>
          </div>
          {alert.userName && (
            <p style={{ color: "#9aa0a6", fontSize: 11, marginTop: 2 }}>
              User: <strong style={{ color: "#e8eaed" }}>{alert.userName}</strong>
            </p>
          )}
        </div>
        <button onClick={onDismiss} style={{ background: "none", border: "none", cursor: "pointer", color: "#9aa0a6", padding: 2, flexShrink: 0 }}>
          <XIcon size={14} />
        </button>
      </div>

      {/* Reason */}
      {alert.reason && (
        <p style={{ color: "#9aa0a6", fontSize: 12, lineHeight: 1.4, marginBottom: 8, paddingLeft: 36 }}>
          {alert.reason}
        </p>
      )}

      {/* Footer */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, paddingLeft: 36 }}>
        {alert.autoReport ? (
          <div style={{ display: "flex", alignItems: "center", gap: 4, color: config.accent, fontSize: 11, fontWeight: 600 }}>
            <FlagIcon size={11} />
            Auto-reported to Trust & Safety
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: 4, color: "#9aa0a6", fontSize: 11 }}>
            <ShieldAlertIcon size={11} />
            Message blocked
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main overlay component ─────────────────────────────────────────────────────
export function ContentSafetyOverlay({ alerts, onDismiss }) {
  if (!alerts || alerts.length === 0) return null;

  return (
    <>
      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(110%); opacity: 0; }
          to   { transform: translateX(0);   opacity: 1; }
        }
      `}</style>
      <div style={{
        position: "fixed",
        bottom: 90,
        right: 16,
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        pointerEvents: "none",
      }}>
        {alerts.map(alert => (
          <div key={alert.id} style={{ pointerEvents: "all" }}>
            <ThreatToast alert={alert} onDismiss={() => onDismiss(alert.id)} />
          </div>
        ))}
      </div>
    </>
  );
}

// ── AI Scanning indicator (small badge in chat header) ───────────────────────
export function AIShieldBadge({ scanning = false, violations = 0 }) {
  return (
    <div
      title={`AI Content Safety${violations > 0 ? ` — ${violations} violation(s) this session` : " — Active"}`}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 4,
        padding: "3px 8px",
        borderRadius: 20,
        background: violations > 0 ? "#ea433520" : "#34a85320",
        border: `1px solid ${violations > 0 ? "#ea433540" : "#34a85340"}`,
        cursor: "default",
      }}
    >
      {scanning ? (
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#fbbc04", animation: "pulse 1s infinite" }} />
      ) : (
        <ShieldAlertIcon size={10} style={{ color: violations > 0 ? "#ea4335" : "#34a853" }} />
      )}
      <span style={{ fontSize: 10, fontWeight: 600, color: violations > 0 ? "#ea4335" : "#34a853" }}>
        {violations > 0 ? `${violations} flag${violations > 1 ? "s" : ""}` : "AI Safe"}
      </span>
    </div>
  );
}

// ── Blocked message placeholder (replaces blocked message in chat) ────────────
export function BlockedMessageBanner({ category }) {
  return (
    <div style={{
      background: "#1a050520",
      border: "1px solid #ea433530",
      borderRadius: 8,
      padding: "8px 12px",
      display: "flex",
      alignItems: "center",
      gap: 8,
      margin: "4px 0",
    }}>
      <BanIcon size={13} style={{ color: "#ea4335", flexShrink: 0 }} />
      <span style={{ color: "#9aa0a6", fontSize: 12 }}>
        This message was blocked by AI Content Safety.{" "}
        {CATEGORY_LABELS[category] && <span style={{ color: "#ea4335", fontWeight: 600 }}>{CATEGORY_LABELS[category]}</span>}
      </span>
    </div>
  );
}

export default ContentSafetyOverlay;
