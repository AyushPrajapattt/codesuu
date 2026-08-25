/**
 * AI Content Scanner Status Badge
 * 
 * Shows real-time scanning status for video and audio monitoring
 * in session video calls. Provides transparency to users about
 * active content safety scanning.
 */

import { ShieldCheckIcon, ShieldAlertIcon, EyeIcon, MicIcon, VideoIcon, ActivityIcon, AlertTriangleIcon } from "lucide-react";
import { useState, useEffect } from "react";

const COLORS = {
  active:   { bg: "#34a85320", border: "#34a853", text: "#34a853" },
  scanning: { bg: "#1a73e820", border: "#1a73e8", text: "#1a73e8" },
  alert:    { bg: "#fbbc0420", border: "#fbbc04", text: "#fbbc04" },
  critical: { bg: "#ea433520", border: "#ea4335", text: "#ea4335" },
};

/**
 * Compact badge showing AI scanning is active
 */
export function AIScannerBadge({ isActive, stats }) {
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    if (isActive) {
      const interval = setInterval(() => setPulse(p => !p), 2000);
      return () => clearInterval(interval);
    }
  }, [isActive]);

  if (!isActive) return null;

  const color = stats?.violations > 0 ? COLORS.alert : COLORS.active;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 10px 4px 8px",
        background: color.bg,
        border: `1px solid ${color.border}`,
        borderRadius: 6,
        fontSize: 11,
        fontWeight: 600,
        color: color.text,
        transition: "all 0.3s ease",
        opacity: pulse ? 1 : 0.85,
      }}
    >
      <ShieldCheckIcon size={13} style={{ opacity: 0.9 }} />
      <span>AI Scanning Active</span>
      {stats?.violations > 0 && (
        <span
          style={{
            background: COLORS.alert.border,
            color: "#fff",
            padding: "1px 5px",
            borderRadius: 4,
            fontSize: 10,
            fontWeight: 700,
          }}
        >
          {stats.violations}
        </span>
      )}
    </div>
  );
}

/**
 * Detailed scanning stats panel
 */
export function ScanningStatsPanel({ stats, onClose }) {
  if (!stats) return null;

  const { video = {}, audio = {}, totalViolations = 0, uptime = 0 } = stats;

  const formatUptime = (ms) => {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}m ${seconds}s`;
  };

  return (
    <div
      style={{
        position: "absolute",
        top: 50,
        right: 10,
        width: 280,
        background: "#2d2e30",
        border: "1px solid #3c4043",
        borderRadius: 10,
        padding: 14,
        boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
        zIndex: 100,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <ShieldCheckIcon size={16} style={{ color: COLORS.active.text }} />
          <h3 style={{ color: "#e8eaed", fontSize: 13, fontWeight: 600, margin: 0 }}>
            AI Content Scanner
          </h3>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: "#9aa0a6",
              cursor: "pointer",
              fontSize: 16,
            }}
          >
            ×
          </button>
        )}
      </div>

      <div style={{ fontSize: 11, color: "#9aa0a6", marginBottom: 10 }}>
        Real-time monitoring for safety violations
      </div>

      {/* Stats grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
        <StatItem
          icon={VideoIcon}
          label="Video Scans"
          value={video.isScanning ? "Active" : "Inactive"}
          color={video.isScanning ? COLORS.active.text : "#9aa0a6"}
        />
        <StatItem
          icon={MicIcon}
          label="Voice Scan"
          value={!audio.supported ? "Not supported" : audio.isScanning ? "Active" : "Inactive"}
          color={!audio.supported ? "#9aa0a6" : audio.isScanning ? COLORS.active.text : "#9aa0a6"}
        />
        <StatItem
          icon={AlertTriangleIcon}
          label="Violations"
          value={totalViolations}
          color={totalViolations > 0 ? COLORS.alert.text : COLORS.active.text}
        />
        <StatItem
          icon={ActivityIcon}
          label="Uptime"
          value={formatUptime(uptime)}
          color="#1a73e8"
        />
      </div>

      {/* Last scan times */}
      {(video.lastScanTime || audio.lastTranscriptTime) && (
        <div style={{ borderTop: "1px solid #3c4043", paddingTop: 10, fontSize: 10, color: "#9aa0a6" }}>
          {video.lastScanTime && (
            <div style={{ marginBottom: 4 }}>
              Last video scan: {new Date(video.lastScanTime).toLocaleTimeString()}
            </div>
          )}
          {audio.lastTranscriptTime && (
            <div>
              Last voice analysis: {new Date(audio.lastTranscriptTime).toLocaleTimeString()}
            </div>
          )}
        </div>
      )}

      {/* Info message */}
      <div
        style={{
          marginTop: 10,
          padding: 8,
          background: "#1a73e810",
          border: "1px solid #1a73e830",
          borderRadius: 6,
          fontSize: 10,
          color: "#9aa0a6",
          lineHeight: 1.4,
        }}
      >
        <EyeIcon size={10} style={{ display: "inline", marginRight: 4, verticalAlign: "middle" }} />
        AI monitors video and audio for safety violations including inappropriate content,
        terrorism, violence, and illegal activities.
      </div>
    </div>
  );
}

function StatItem({ icon: Icon, label, value, color }) {
  return (
    <div
      style={{
        background: "#202124",
        border: "1px solid #3c4043",
        borderRadius: 6,
        padding: "6px 8px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 3 }}>
        <Icon size={10} style={{ color }} />
        <span style={{ fontSize: 9, color: "#9aa0a6", textTransform: "uppercase", letterSpacing: "0.05em" }}>
          {label}
        </span>
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, color }}>
        {value}
      </div>
    </div>
  );
}

/**
 * Scanning activity indicator (animated)
 */
export function ScanningIndicator({ isScanning, type = "video" }) {
  if (!isScanning) return null;

  const Icon = type === "video" ? VideoIcon : MicIcon;
  const color = COLORS.scanning.text;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "3px 8px",
        background: COLORS.scanning.bg,
        border: `1px solid ${COLORS.scanning.border}`,
        borderRadius: 4,
        fontSize: 10,
        color,
      }}
    >
      <div
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: color,
          animation: "pulse 1.5s ease-in-out infinite",
        }}
      />
      <Icon size={10} />
      <span>Scanning...</span>
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(0.8); }
        }
      `}</style>
    </div>
  );
}

/**
 * Violation alert toast
 */
export function ViolationAlert({ violation, onDismiss }) {
  if (!violation) return null;

  const color = violation.level === "critical" 
    ? COLORS.critical 
    : violation.level === "blocked"
    ? COLORS.alert
    : COLORS.alert;

  return (
    <div
      style={{
        position: "fixed",
        top: 20,
        right: 20,
        maxWidth: 350,
        background: "#2d2e30",
        border: `2px solid ${color.border}`,
        borderRadius: 10,
        padding: 14,
        boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
        zIndex: 1000,
        animation: "slideIn 0.3s ease-out",
      }}
    >
      <div style={{ display: "flex", alignItems: "start", gap: 10 }}>
        <ShieldAlertIcon size={20} style={{ color: color.text, flexShrink: 0, marginTop: 2 }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#e8eaed", marginBottom: 4 }}>
            Content Safety Alert
          </div>
          <div style={{ fontSize: 11, color: "#9aa0a6", marginBottom: 6 }}>
            {violation.type === "video" ? "📹 Video frame" : "🎙️ Voice"} flagged:{" "}
            <strong style={{ color: color.text }}>{violation.category}</strong>
          </div>
          {violation.reason && (
            <div style={{ fontSize: 10, color: "#9aa0a6", marginBottom: 6 }}>
              {violation.reason}
            </div>
          )}
          {violation.transcript && (
            <div style={{ fontSize: 10, color: "#9aa0a6", background: "#00000040", borderRadius: 4, padding: "4px 6px", marginBottom: 6, fontStyle: "italic" }}>
              "{violation.transcript.slice(0, 80)}{violation.transcript.length > 80 ? "…" : ""}"
            </div>
          )}
          {violation.autoReport && (
            <div
              style={{
                fontSize: 10,
                color: COLORS.critical.text,
                background: COLORS.critical.bg,
                border: `1px solid ${COLORS.critical.border}`,
                borderRadius: 4,
                padding: "3px 6px",
                marginTop: 6,
              }}
            >
              This violation has been automatically reported to moderators.
            </div>
          )}
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            style={{
              background: "transparent",
              border: "none",
              color: "#9aa0a6",
              cursor: "pointer",
              fontSize: 18,
              padding: 0,
              lineHeight: 1,
            }}
          >
            ×
          </button>
        )}
      </div>
      <style>{`
        @keyframes slideIn {
          from {
            transform: translateX(400px);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
}
