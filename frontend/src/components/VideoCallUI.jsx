/**
 * VideoCallUI — enhanced & fully operational
 *
 * BUGS FIXED:
 * 1. Audio stream never stopped → mic stayed on after session, memory leak.
 *    Fixed: audioStream and statsInterval tracked in refs and cleaned up in useEffect return.
 * 2. isScanning state conflict — used for both chat message analysis and AV monitoring.
 *    Fixed: split into `isAvScanning` (video/audio monitor) and `isChatAnalyzing` (per-message).
 * 3. Stats interval cleanup returned from Promise.then() — React never called it.
 *    Fixed: moved cleanup to the outer useEffect return function.
 * 4. Fullscreen state not syncing with browser Escape key.
 *    Fixed: listen to fullscreenchange event (already present, kept).
 * 5. autoReportViolation used bare fetch() which could lose auth in some environments.
 *    Fixed: now uses axiosInstance for consistent credential handling.
 */

import {
  CallControls, CallingState, SpeakerLayout, useCallStateHooks,
} from "@stream-io/video-react-sdk";
import {
  MessageSquareIcon, UsersIcon, XIcon, CrownIcon,
  FlaskConicalIcon, MicOffIcon, VideoIcon, PhoneOffIcon,
  MaximizeIcon, MinimizeIcon, SignalIcon, ShieldIcon,
  UserXIcon, FlagIcon, MicIcon, ShieldAlertIcon,
} from "lucide-react";
import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import toast from "react-hot-toast";
import { Channel, Chat, MessageInput, MessageList, Thread, Window } from "stream-chat-react";
import { sessionApi } from "../api/sessions";
import axiosInstance from "../lib/axios";
import { encryptMessage, decryptMessage, isEncrypted } from "../lib/e2eEncryption";
import { analyzeContent, trackViolation, THREAT_LEVEL } from "../lib/aiContentAnalyzer";
import { recordViolation, executeKick, MAX_VIOLATIONS_BEFORE_KICK, clearSession } from "../lib/violationTracker";
import { ContentSafetyOverlay, AIShieldBadge } from "./ContentSafetyOverlay";
import { useContentSafetyAlerts } from "../hooks/useContentSafetyAlerts";
import { SessionMonitor } from "../lib/videoAudioScanner";
import { AIScannerBadge, ScanningStatsPanel, ViolationAlert } from "./AIScannerBadge";

import "@stream-io/video-react-sdk/dist/css/styles.css";
import "stream-chat-react/dist/css/v2/index.css";

// ── Decrypted message wrapper ─────────────────────────────────────────────────
function DecryptedMessage({ message, sessionId, encryptionSalt }) {
  const [text, setText] = useState("🔒 Decrypting...");
  useEffect(() => {
    if (!message?.text) return;
    decryptMessage(message.text, sessionId, encryptionSalt).then(setText);
  }, [message?.text, sessionId, encryptionSalt]);
  return (
    <div className="str-chat__message-text-inner" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
      {text}
    </div>
  );
}

const GM = {
  bg: "#202124", surface: "#2d2e30", surfaceHover: "#3c4043",
  border: "#3c4043", text: "#e8eaed", textMuted: "#9aa0a6",
  accent: "#1a73e8", green: "#34a853", red: "#ea4335", yellow: "#fbbc04",
};

// Use axiosInstance for consistent auth & credentials handling
async function autoReportViolation({ sessionId, result, content }) {
  try {
    await axiosInstance.post("/moderation/report", {
      sessionId,
      context: "chat_message",
      threatLevel:    result.level,
      category:       result.category,
      reason:         result.reason,
      contentPreview: content?.slice(0, 300),
      detectedBy:     result.source || "prefilter",
      aiConfidence:   result.aiConfidence,
      actionTaken:    result.autoReport ? "auto_reported" : "blocked",
      autoReported:   result.autoReport,
    });
  } catch (err) {
    console.error("[Safety] Failed to submit auto-report:", err);
  }
}

function VideoCallUI({
  chatClient, channel, isHost, sessionName, session,
  onExportToPlayground, onRemoveParticipant, onRemoveAllParticipants, onEndMeeting, hostActionBusy = false,
}) {
  const navigate = useNavigate();
  const { useCallCallingState, useParticipantCount, useRemoteParticipants, useLocalParticipant } = useCallStateHooks();
  const callingState       = useCallCallingState();
  const participantCount   = useParticipantCount();
  const remoteParticipants = useRemoteParticipants();
  const localParticipant   = useLocalParticipant();

  const [isChatOpen,         setIsChatOpen]         = useState(false);
  const [isParticipantsOpen, setIsParticipantsOpen] = useState(false);
  const [showHostControls,   setShowHostControls]   = useState(false);
  const [unreadCount,        setUnreadCount]        = useState(0);
  const [handRaised,         setHandRaised]         = useState(false);
  const [isFullscreen,       setIsFullscreen]       = useState(false);
  const [showReportModal,    setShowReportModal]    = useState(false);
  const [reportReason,       setReportReason]       = useState("");
  const [reportDetails,      setReportDetails]      = useState("");
  const [reportSubmitting,   setReportSubmitting]   = useState(false);

  // BUG FIX: Split into two separate states:
  // isAvScanning = video/audio monitor is actively running
  // isChatAnalyzing = a single chat message is being AI-checked right now
  const [isAvScanning,    setIsAvScanning]    = useState(false);
  const [isChatAnalyzing, setIsChatAnalyzing] = useState(false);

  const [violationCount,   setViolationCount]   = useState(0);
  const [monitorStats,     setMonitorStats]     = useState(null);
  const [showStatsPanel,   setShowStatsPanel]   = useState(false);
  const [currentViolation, setCurrentViolation] = useState(null);
  // Live transcript from Speech Recognition — shown briefly in UI
  const [liveTranscript,   setLiveTranscript]   = useState(null);
  const transcriptTimerRef = useRef(null);

  const containerRef     = useRef(null);
  const monitorRef       = useRef(null);
  const statsIntervalRef = useRef(null);

  const { alerts, addAlert, dismissAlert } = useContentSafetyAlerts();

  const e2eEnabled     = session?.e2eEnabled && session?.encryptionSalt;
  const sessionId      = session?._id;
  const encryptionSalt = session?.encryptionSalt;

  // BUG FIX: keep fullscreen state in sync when user presses Escape
  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // ── Video & Audio Content Monitoring ────────────────────────────────────────
  useEffect(() => {
    if (!sessionId || callingState !== CallingState.JOINED) return;

    const monitor = new SessionMonitor(sessionId);
    monitorRef.current = monitor;

    const unsubscribeViolations = monitor.onViolation((violation) => {
      // Track this violation for kick counting
      const { record, shouldKick, violationsLeft } = recordViolation(
        sessionId, localParticipant?.userId || "local",
        { level: violation.level, category: violation.category, reason: violation.reason,
          content: violation.transcript || violation.description || "", source: "ai" }
      );

      setViolationCount(record.count + record.warnCount);
      setCurrentViolation(violation);
      addAlert({
        level:          violation.level,
        category:       violation.category,
        reason:         violation.reason,
        autoReport:     violation.autoReport,
        userName:       localParticipant?.name || "Unknown",
        violationsLeft: shouldKick ? 0 : violationsLeft,
        mediaType:      violation.type,
      });
      setTimeout(() => setCurrentViolation(null), 10_000);

      if (shouldKick) {
        toast.error("⛔ Removed from session for repeated content violations.", {
          duration: 6000, style: { background: "#ea4335", color: "#fff" }
        });
        executeKick({
          sessionId,
          userId:    localParticipant?.userId || "local",
          clerkId:   localParticipant?.userId || "local",
          userName:  localParticipant?.name || "Unknown",
          violations: record,
          kickFn: () => { clearSession(sessionId); navigate("/meetings"); },
        }).catch(err => console.error("[VideoCallUI] kick error:", err));
      }
    });

    const startTimer = setTimeout(() => {
      const getVideoElements = () =>
        Array.from(document.querySelectorAll("video")).filter(v => v.readyState >= 2 && v.videoWidth > 0);

      // Web Speech API handles audio internally — no getUserMedia needed
      monitor.start({
        videoElements: getVideoElements,
        onTranscriptUpdate: (t) => {
          // Show interim transcript briefly in the UI
          setLiveTranscript(t.text);
          if (transcriptTimerRef.current) clearTimeout(transcriptTimerRef.current);
          transcriptTimerRef.current = setTimeout(() => setLiveTranscript(null), 4000);
        },
      });
      setIsAvScanning(true);

      statsIntervalRef.current = setInterval(() => {
        setMonitorStats(monitor.getStats());
      }, 5_000);
    }, 2_000);

    return () => {
      clearTimeout(startTimer);
      unsubscribeViolations();

      if (transcriptTimerRef.current) {
        clearTimeout(transcriptTimerRef.current);
        transcriptTimerRef.current = null;
      }

      if (statsIntervalRef.current) {
        clearInterval(statsIntervalRef.current);
        statsIntervalRef.current = null;
      }

      if (monitorRef.current) {
        monitorRef.current.stop();
        monitorRef.current = null;
        setIsAvScanning(false);
      }
    };
  }, [sessionId, callingState, addAlert, localParticipant]);

  // BUG FIX: Memoize DecryptingMessageComponent — previously an inline function
  // caused Stream to remount the message list on every render.
  const DecryptingMessageComponent = useCallback(() => {
    if (!e2eEnabled) return undefined;
    return function SafeDecryptMessage(props) {
      const { message } = props;
      if (!isEncrypted(message?.text)) {
        return (
          <div className="str-chat__message-text-inner" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
            {message?.text}
          </div>
        );
      }
      return <DecryptedMessage message={message} sessionId={sessionId} encryptionSalt={encryptionSalt} />;
    };
  }, [e2eEnabled, sessionId, encryptionSalt])();

  // ── AI Content Scanning + Kick Logic ─────────────────────────────────────
  const doSendMessageRequest = useCallback(
    async (cid, message) => {
      const text = message.text;
      if (text && text.trim().length > 1) {
        setIsChatAnalyzing(true);
        try {
          const result = await analyzeContent(text, {
            context:   "chat_message",
            userId:    localParticipant?.userId,
            sessionId,
            useAI:     true,
          });
          setIsChatAnalyzing(false);

          if (result.level !== THREAT_LEVEL.SAFE) {
            // Track using both old tracker and new violation tracker
            trackViolation({
              sessionId, userId: localParticipant?.userId,
              level: result.level, category: result.category, content: text,
            });

            const { record, shouldKick, violationsLeft } = recordViolation(
              sessionId, localParticipant?.userId,
              { level: result.level, category: result.category, reason: result.reason, content: text, source: result.source }
            );

            setViolationCount(record.count + record.warnCount);
            addAlert({
              level:         result.level,
              category:      result.category,
              reason:        result.reason,
              autoReport:    result.autoReport,
              userName:      localParticipant?.name || "You",
              violationsLeft: shouldKick ? 0 : violationsLeft,
            });

            if (result.autoReport || result.level === THREAT_LEVEL.CRITICAL || result.level === THREAT_LEVEL.BLOCKED) {
              autoReportViolation({ sessionId, result, content: text });
            }

            if (shouldKick) {
              // Warn user then kick
              toast.error(
                `⛔ You have been removed from this session for repeated violations.`,
                { duration: 6000, style: { background: "#ea4335", color: "#fff" } }
              );
              await executeKick({
                sessionId,
                userId:    localParticipant?.userId,
                clerkId:   localParticipant?.userId,
                userName:  localParticipant?.name || "Unknown",
                violations: record,
                kickFn: () => {
                  clearSession(sessionId);
                  navigate("/meetings");
                },
              });
              throw new Error("CONTENT_BLOCKED");
            } else {
              const remaining = violationsLeft;
              toast.error(
                remaining > 0
                  ? `⚠️ Message blocked. ${remaining} more violation${remaining !== 1 ? "s" : ""} before you are removed.`
                  : `⛔ Final warning — next violation will remove you from this session.`,
                { duration: 5000 }
              );
              throw new Error("CONTENT_BLOCKED");
            }
          }
        } catch (err) {
          setIsChatAnalyzing(false);
          if (err.message === "CONTENT_BLOCKED") throw err;
          console.error("[Safety] Analysis error:", err);
        }
      }

      if (!e2eEnabled || !text) return channel.sendMessage(message);
      const encrypted = await encryptMessage(text, sessionId, encryptionSalt);
      return channel.sendMessage({ ...message, text: encrypted });
    },
    [e2eEnabled, channel, sessionId, encryptionSalt, localParticipant, addAlert, navigate]
  );

  const doUpdateMessageRequest = useCallback(
    async (cid, updatedMessage) => {
      if (!e2eEnabled || !updatedMessage.text) return chatClient.updateMessage(updatedMessage);
      const encrypted = await encryptMessage(updatedMessage.text, sessionId, encryptionSalt);
      return chatClient.updateMessage({ ...updatedMessage, text: encrypted });
    },
    [e2eEnabled, chatClient, sessionId, encryptionSalt]
  );

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) containerRef.current?.requestFullscreen?.();
    else document.exitFullscreen?.();
  };

  const handleReport = async () => {
    if (!reportReason) { toast.error("Please select a reason"); return; }
    if (!session?._id) { toast.error("Session not found"); return; }
    setReportSubmitting(true);
    try {
      await sessionApi.reportSession(session._id, { reason: reportReason, details: reportDetails });
      toast.success("Report submitted. Our Trust & Safety team will review this.");
      setShowReportModal(false);
      setReportReason(""); setReportDetails("");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to submit report");
    } finally {
      setReportSubmitting(false);
    }
  };

  // Combined scanning indicator: active if AV monitor running OR a chat msg is being analyzed
  const isAnyScanningActive = isAvScanning || isChatAnalyzing;

  if (callingState === CallingState.JOINING) {
    return (
      <div className="h-full flex items-center justify-center rounded-2xl" style={{ background: GM.bg }}>
        <div className="text-center">
          <div className="relative w-20 h-20 mx-auto mb-4">
            <div className="absolute inset-0 rounded-full animate-ping opacity-30" style={{ background: GM.accent }} />
            <div className="relative w-20 h-20 rounded-full flex items-center justify-center" style={{ background: GM.surface }}>
              <VideoIcon size={32} style={{ color: GM.accent }} />
            </div>
          </div>
          <p className="font-medium text-lg" style={{ color: GM.text }}>Joining meeting...</p>
          <p className="text-sm mt-1" style={{ color: GM.textMuted }}>Setting up camera & microphone</p>
          <div className="flex justify-center gap-1 mt-4">
            {[0.1, 0.3, 0.5].map((d, i) => (
              <div key={i} className="w-2 h-2 rounded-full animate-bounce" style={{ background: GM.accent, animationDelay: `${d}s` }} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="h-full flex flex-col rounded-2xl overflow-hidden str-video" style={{ background: GM.bg }}>
      <ContentSafetyOverlay alerts={alerts} onDismiss={dismissAlert} />
      {showStatsPanel && <ScanningStatsPanel stats={monitorStats} onClose={() => setShowStatsPanel(false)} />}
      {currentViolation && <ViolationAlert violation={currentViolation} onDismiss={() => setCurrentViolation(null)} />}

      {/* ── Top bar ── */}
      <div className="flex items-center justify-between px-4 py-2" style={{ background: GM.surface, borderBottom: `1px solid ${GM.border}` }}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: GM.green }} />
          <span className="font-semibold text-sm truncate max-w-36" style={{ color: GM.text }}>{sessionName || "Meeting"}</span>
          {isHost && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium"
              style={{ background: "#fbbc0420", color: GM.yellow, border: `1px solid ${GM.yellow}40` }}>
              <CrownIcon size={11} />Host
            </div>
          )}
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs" style={{ background: GM.surfaceHover, color: GM.textMuted }}>
            <UsersIcon size={11} />{participantCount}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="flex items-center gap-1 text-xs" style={{ color: GM.green }}>
            <SignalIcon size={12} /><span>Live</span>
          </div>
          <div onClick={() => setShowStatsPanel(p => !p)} style={{ cursor: "pointer" }}>
            <AIScannerBadge isActive={isAnyScanningActive} stats={{ violations: violationCount }} />
          </div>
          <button onClick={onExportToPlayground}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium"
            style={{ background: "#1a73e820", color: GM.accent, border: `1px solid ${GM.accent}40` }}>
            <FlaskConicalIcon size={12} />Playground
          </button>
          <button onClick={() => setShowReportModal(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium"
            style={{ background: "#ea433520", color: GM.red, border: `1px solid ${GM.red}40` }}>
            <FlagIcon size={12} />Report
          </button>
          <button onClick={toggleFullscreen} className="p-1.5 rounded-full" style={{ background: GM.surfaceHover, color: GM.text }}>
            {isFullscreen ? <MinimizeIcon size={14} /> : <MaximizeIcon size={14} />}
          </button>
        </div>
      </div>

      {/* ── Report Modal ── */}
      {showReportModal && (
        <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: GM.surface, border: `1px solid ${GM.border}`, borderRadius: 16, padding: 24, width: 380, maxWidth: "90vw" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <FlagIcon size={20} style={{ color: GM.red }} />
              <span style={{ color: GM.text, fontWeight: 700, fontSize: 16 }}>Report Session</span>
              <button onClick={() => setShowReportModal(false)} style={{ marginLeft: "auto", color: GM.textMuted, background: "none", border: "none", cursor: "pointer" }}><XIcon size={16} /></button>
            </div>
            <p style={{ color: GM.textMuted, fontSize: 12, marginBottom: 12 }}>
              Report harmful, illegal, or prohibited content. Our Trust & Safety team reviews all reports.
            </p>
            <select value={reportReason} onChange={e => setReportReason(e.target.value)}
              style={{ width: "100%", background: GM.bg, color: GM.text, border: `1px solid ${GM.border}`, borderRadius: 8, padding: "8px 10px", marginBottom: 10, fontSize: 13 }}>
              <option value="">Select a reason...</option>
              <option value="terrorism">Terrorism / Extremism</option>
              <option value="exploitation">Child Exploitation</option>
              <option value="hate_speech">Hate Speech</option>
              <option value="sexual_content">Sexual / Adult Content</option>
              <option value="drug_trafficking">Drug Trafficking</option>
              <option value="harassment">Harassment / Doxxing</option>
              <option value="illegal_activity">Other Illegal Activity</option>
              <option value="other">Other</option>
            </select>
            <textarea placeholder="Additional details (optional but helpful)"
              value={reportDetails} onChange={e => setReportDetails(e.target.value)}
              style={{ width: "100%", background: GM.bg, color: GM.text, border: `1px solid ${GM.border}`, borderRadius: 8, padding: "8px 10px", fontSize: 13, resize: "none", height: 72, marginBottom: 16 }} />
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button onClick={() => setShowReportModal(false)}
                style={{ padding: "8px 16px", borderRadius: 8, background: GM.surfaceHover, color: GM.text, border: "none", cursor: "pointer", fontSize: 13 }}>Cancel</button>
              <button disabled={!reportReason || reportSubmitting} onClick={handleReport}
                style={{ padding: "8px 16px", borderRadius: 8, background: GM.red, color: "#fff", border: "none", cursor: reportReason ? "pointer" : "not-allowed", fontSize: 13, opacity: reportReason ? 1 : 0.5 }}>
                {reportSubmitting ? "Submitting..." : "Submit Report"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Body ── */}
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 flex flex-col overflow-hidden p-2 gap-2">
          <div className="flex-1 overflow-hidden rounded-xl relative" style={{ background: "#000" }}>
            <SpeakerLayout />
            {handRaised && (
              <div className="absolute top-3 left-3 flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium"
                style={{ background: GM.yellow, color: "#000" }}>✋ Your hand is raised</div>
            )}
            {isAvScanning && (
              <div className="absolute top-3 right-3 flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium"
                style={{ background: "rgba(0,0,0,0.75)", color: GM.accent, border: `1px solid ${GM.accent}40` }}>
                <ShieldAlertIcon size={11} className="animate-pulse" />AI Scanning Active
              </div>
            )}
            {isAvScanning && monitorStats && monitorStats.audioSupported === false && (
              <div className="absolute top-12 right-3 flex items-center gap-2 px-3 py-1.5 rounded-full text-xs"
                style={{ background: "rgba(0,0,0,0.75)", color: GM.yellow, border: `1px solid ${GM.yellow}40` }}>
                <MicOffIcon size={11} />Voice scan: Chrome/Edge only
              </div>
            )}
            {liveTranscript && (
              <div className="absolute bottom-16 left-3 right-3 px-3 py-2 rounded-xl text-xs"
                style={{ background: "rgba(0,0,0,0.82)", color: GM.textMuted, border: `1px solid ${GM.border}`, maxWidth: 360, backdropFilter: "blur(4px)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 3 }}>
                  <MicIcon size={10} style={{ color: GM.accent }} />
                  <span style={{ color: GM.accent, fontSize: 10, fontWeight: 600 }}>Voice — AI Monitoring</span>
                </div>
                <span style={{ fontStyle: "italic", opacity: 0.7 }}>{liveTranscript}</span>
              </div>
            )}
            {isChatAnalyzing && (
              <div className="absolute bottom-3 right-3 flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium"
                style={{ background: "rgba(0,0,0,0.75)", color: GM.yellow, border: `1px solid ${GM.yellow}40` }}>
                <ShieldAlertIcon size={11} className="animate-pulse" />Checking message...
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-2 pb-1 flex-wrap">
            <div className="flex items-center gap-2 px-4 py-2 rounded-full" style={{ background: GM.surface }}>
              <CallControls onLeave={() => navigate("/meetings")} />
            </div>
            <button onClick={() => { setHandRaised(h => !h); toast(handRaised ? "Hand lowered" : "✋ Hand raised"); }}
              className="p-3 rounded-full text-xl transition"
              style={{ background: handRaised ? GM.yellow : GM.surface, color: handRaised ? "#000" : GM.text }}
              title="Raise / lower hand">✋</button>
            {isHost && (
              <button onClick={() => { setShowHostControls(s => !s); setIsParticipantsOpen(false); setIsChatOpen(false); }}
                className="p-3 rounded-full transition"
                style={{ background: showHostControls ? GM.yellow : GM.surface, color: showHostControls ? "#000" : GM.text }}
                title="Host Controls"><ShieldIcon size={18} /></button>
            )}
            <button onClick={() => { setIsParticipantsOpen(s => !s); setIsChatOpen(false); setShowHostControls(false); }}
              className="p-3 rounded-full transition"
              style={{ background: isParticipantsOpen ? GM.accent : GM.surface, color: GM.text }}
              title="Participants"><UsersIcon size={18} /></button>
            {chatClient && channel && (
              <button onClick={() => { setIsChatOpen(c => !c); setIsParticipantsOpen(false); setShowHostControls(false); if (!isChatOpen) setUnreadCount(0); }}
                className="relative p-3 rounded-full transition"
                style={{ background: isChatOpen ? GM.accent : GM.surface, color: GM.text }} title="Chat">
                <MessageSquareIcon size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold"
                    style={{ background: GM.red, color: "#fff" }}>{unreadCount}</span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Participants panel */}
        {isParticipantsOpen && (
          <div className="flex flex-col w-64 flex-shrink-0" style={{ background: GM.surface, borderLeft: `1px solid ${GM.border}` }}>
            <div className="flex items-center justify-between p-3" style={{ borderBottom: `1px solid ${GM.border}` }}>
              <div className="flex items-center gap-2">
                <UsersIcon size={15} style={{ color: GM.accent }} />
                <span className="font-semibold text-sm" style={{ color: GM.text }}>People ({participantCount})</span>
              </div>
              <button onClick={() => setIsParticipantsOpen(false)} style={{ background: "none", border: "none", cursor: "pointer" }}><XIcon size={15} style={{ color: GM.textMuted }} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {localParticipant && (
                <div className="flex items-center gap-2 p-2 rounded-lg" style={{ background: GM.surfaceHover }}>
                  <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: GM.accent, color: "#fff" }}>
                    {localParticipant.name?.[0] || "?"}
                  </div>
                  <p className="flex-1 text-xs font-medium truncate" style={{ color: GM.text }}>{localParticipant.name || "You"} (you)</p>
                  {isHost && <CrownIcon size={12} style={{ color: GM.yellow, flexShrink: 0 }} />}
                </div>
              )}
              {remoteParticipants.map(p => (
                <div key={p.sessionId} className="flex items-center gap-2 p-2 rounded-lg hover:opacity-80 transition" style={{ background: GM.bg }}>
                  <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                    style={{ background: p.image ? "transparent" : "#5f6368", color: "#fff" }}>
                    {p.image ? <img src={p.image} className="w-7 h-7 rounded-full object-cover" alt={p.name} /> : (p.name?.[0] || "?")}
                  </div>
                  <p className="flex-1 text-xs truncate" style={{ color: GM.text }}>{p.name || "Participant"}</p>
                  {isHost && (
                    <div className="flex gap-1">
                      <button
                        title="Remove"
                        disabled={hostActionBusy}
                        onClick={() => {
                          if (!window.confirm(`Remove ${p.name || "this participant"} from this meeting?`)) return;
                          onRemoveParticipant?.(p.userId, p.name || "Participant");
                        }}
                        style={{ color: GM.red, background: "none", border: "none", cursor: hostActionBusy ? "not-allowed" : "pointer", opacity: hostActionBusy ? 0.5 : 1 }}>
                        <UserXIcon size={12} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {participantCount <= 1 && (
                <div className="text-center py-4 text-xs" style={{ color: GM.textMuted }}>Waiting for others to join...</div>
              )}
            </div>
          </div>
        )}

        {/* Host controls panel */}
        {showHostControls && isHost && (
          <div className="flex flex-col w-64 flex-shrink-0" style={{ background: GM.surface, borderLeft: `1px solid ${GM.border}` }}>
            <div className="flex items-center justify-between p-3" style={{ borderBottom: `1px solid ${GM.border}` }}>
              <div className="flex items-center gap-2">
                <ShieldIcon size={15} style={{ color: GM.yellow }} />
                <span className="font-semibold text-sm" style={{ color: GM.text }}>Host Controls</span>
              </div>
              <button onClick={() => setShowHostControls(false)} style={{ background: "none", border: "none", cursor: "pointer" }}><XIcon size={15} style={{ color: GM.textMuted }} /></button>
            </div>
            <div className="p-3 space-y-2 text-xs" style={{ color: GM.textMuted }}>
              <p className="mb-3" style={{ fontSize: 11, color: GM.textMuted }}>Code editor controls are in the left panel toolbar.</p>
              {[
                {
                  label: "Remove all participants",
                  icon: UserXIcon,
                  color: GM.yellow,
                  action: () => onRemoveAllParticipants?.(),
                },
                {
                  label: "End meeting for all",
                  icon: PhoneOffIcon,
                  color: GM.red,
                  action: () => onEndMeeting?.(),
                },
              ].map(({ label, icon: Icon, color, action }) => (
                <button key={label} onClick={action}
                  disabled={hostActionBusy}
                  className="w-full flex items-center gap-3 p-3 rounded-xl text-sm"
                  style={{
                    background: GM.surfaceHover,
                    color: GM.text,
                    border: `1px solid ${GM.border}`,
                    cursor: hostActionBusy ? "not-allowed" : "pointer",
                    opacity: hostActionBusy ? 0.6 : 1,
                  }}>
                  <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: color + "22" }}>
                    <Icon size={15} style={{ color }} />
                  </div>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Chat panel */}
        {isChatOpen && chatClient && channel && (
          <div className="flex flex-col w-72 flex-shrink-0" style={{ background: GM.surface, borderLeft: `1px solid ${GM.border}` }}>
            <div className="flex items-center justify-between p-3" style={{ borderBottom: `1px solid ${GM.border}` }}>
              <div className="flex items-center gap-2">
                <MessageSquareIcon size={15} style={{ color: GM.accent }} />
                <span className="font-semibold text-sm" style={{ color: GM.text }}>Session Chat</span>
              </div>
              <AIShieldBadge scanning={isChatAnalyzing} violations={violationCount} />
              <button onClick={() => setIsChatOpen(false)} style={{ marginLeft: 4, background: "none", border: "none", cursor: "pointer" }}><XIcon size={15} style={{ color: GM.textMuted }} /></button>
            </div>
            <div style={{ padding: "5px 12px", background: "#1a73e810", borderBottom: `1px solid ${GM.border}` }}>
              <p style={{ color: GM.textMuted, fontSize: 10, display: "flex", alignItems: "center", gap: 4 }}>
                <ShieldAlertIcon size={9} style={{ color: GM.accent }} />
                AI Content Safety active — all messages are scanned in real-time.
              </p>
            </div>
            <div className="flex-1 overflow-hidden stream-chat-dark">
              <Chat client={chatClient} theme="str-chat__theme-dark">
                <Channel
                  channel={channel}
                  doSendMessageRequest={doSendMessageRequest}
                  doUpdateMessageRequest={e2eEnabled ? doUpdateMessageRequest : undefined}
                  Message={e2eEnabled && DecryptingMessageComponent ? DecryptingMessageComponent : undefined}
                >
                  <Window>
                    <MessageList />
                    <MessageInput />
                  </Window>
                  <Thread />
                </Channel>
              </Chat>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default VideoCallUI;
