import { useUser } from "@clerk/clerk-react";
import { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate, useParams } from "react-router";
import { useEndSession, useJoinSession, useLeaveSession, useSessionById, useRemoveParticipant, useUpdateHostControls } from "../hooks/useSessions";
import { useCodeCollab } from "../hooks/useCodeCollab";
import { useFileSystem } from "../hooks/useFileSystem";
import { FileExplorer, FileTabs, FileTypeBadge } from "../components/FileExplorer";
import { executeCode, LANGUAGE_DISPLAY, LANGUAGE_VERSIONS, STARTER_CODE } from "../lib/onecompiler";
import { isPreviewSupported } from "../lib/livePreview";
import axiosInstance from "../lib/axios";
import { sessionApi } from "../api/sessions";
import Navbar from "../components/Navbar";
import LivePreviewPane from "../components/LivePreviewPane";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import {
  Loader2Icon, LogOutIcon, PhoneOffIcon, PlayIcon, DownloadIcon,
  UploadIcon, CopyIcon, CheckIcon, VideoIcon, TerminalIcon,
  CrownIcon, LockIcon, UnlockIcon, FlaskConicalIcon, SaveIcon,
  ShieldIcon, EyeIcon, KeyboardIcon, ZapIcon, AlertCircleIcon,
  GitBranchIcon, XIcon, RefreshCwIcon, UsersIcon, ClockIcon,
  ShieldCheckIcon, PlusIcon, FileIcon, FolderOpenIcon, SearchIcon,
  ChevronDownIcon, ChevronRightIcon, AlignLeftIcon, RotateCcwIcon,
  SettingsIcon, Columns2Icon, LinkIcon, HashIcon,
} from "lucide-react";
import Editor from "@monaco-editor/react";
import useStreamClient from "../hooks/useStreamClient";
import { StreamCall, StreamVideo } from "@stream-io/video-react-sdk";
import VideoCallUI from "../components/VideoCallUI";
import { WaitingRoomLobby, WaitingRoomHost } from "../components/WaitingRoom";
import PasswordPrompt from "../components/PasswordPrompt";
import { E2EBadge } from "../components/E2EBadge";
import toast from "react-hot-toast";

// ── Design tokens (GitHub dark — matches Playground) ─────────────────────────
const BG     = "#0d1117";
const PANEL  = "#161b22";
const RAIL   = "#21262d";
const BORDER = "#30363d";
const TEXT   = "#e6edf3";
const MUTED  = "#8b949e";
const ACCENT = "#388bfd";
const GREEN  = "#3fb950";
const RED    = "#f85149";
const T = { bg:BG, panel:PANEL, rail:RAIL, border:BORDER, text:TEXT, muted:MUTED, accent:ACCENT };
const CODE_TRANSFER_KEY = "codesuu_playground_export";
const DEFAULT_HOST_CONTROLS = {
  lockEditor: false,
  participantCanRun: true,
  shareOutput: true,
  lockLanguage: false,
};
const SIDEBAR_MIN_WIDTH = 180;
const SIDEBAR_MAX_WIDTH = 420;
const PREVIEW_MIN_WIDTH = 280;
const TERMINAL_MIN_HEIGHT = 130;

function normalizeHostControls(controls = {}) {
  return {
    lockEditor: Boolean(controls.lockEditor),
    participantCanRun: controls.participantCanRun !== false,
    shareOutput: controls.shareOutput !== false,
    lockLanguage: Boolean(controls.lockLanguage),
  };
}

// ── Terminal output component ─────────────────────────────────────────────────
function TerminalOutput({ output, isRunning, executionTime, filename }) {
  const C = { dim:MUTED, prompt:"#79c0ff", success:GREEN, error:RED, warn:"#d29922", info:"#58a6ff" };
  return (
    <div style={{ fontFamily:"'JetBrains Mono','Fira Code',Consolas,monospace", fontSize:12 }}>
      <div className="flex items-center gap-2 mb-2" style={{ color:C.dim }}>
        <span style={{ color:C.success }}>❯</span>
        <span style={{ color:C.info }}>codesuu</span>
        <span>~/session $</span>
        <span style={{ color:TEXT }}>{isRunning ? "executing…" : output ? `run ${filename||""}` : "ready"}</span>
        {executionTime != null && output && !isRunning && (
          <span className="ml-auto" style={{ color:C.dim }}>{executionTime}ms</span>
        )}
      </div>
      {isRunning && (
        <div className="flex items-center gap-2" style={{ color:C.warn }}>
          <Loader2Icon size={12} className="animate-spin" />Compiling…
        </div>
      )}
      {!output && !isRunning && (
        <span style={{ color:C.dim }}>Press <kbd style={{ background:RAIL, color:ACCENT, padding:"1px 5px", borderRadius:3, border:`1px solid ${BORDER}`, fontSize:11 }}>Ctrl+Enter</kbd> to run</span>
      )}
      {output?.success === true && (
        <div>
          <div className="flex items-center gap-1.5 mb-1.5 text-xs" style={{ color:C.success }}><CheckIcon size={11}/>Execution successful</div>
          <pre className="whitespace-pre-wrap leading-relaxed" style={{ color:TEXT }}>{output.output}</pre>
          {output.stderr && <pre className="whitespace-pre-wrap mt-1.5" style={{ color:C.warn }}>{output.stderr}</pre>}
          <div className="flex items-center gap-2 mt-2 pt-2 text-xs" style={{ borderTop:`1px solid ${RAIL}`, color:C.dim }}>
            <ZapIcon size={9}/>Exit code <span style={{ color:C.success }}>0</span>
            {executionTime && <span className="ml-auto">{executionTime}ms</span>}
          </div>
        </div>
      )}
      {output?.success === false && (
        <div>
          {output.output && <pre className="whitespace-pre-wrap mb-1.5" style={{ color:TEXT }}>{output.output}</pre>}
          <div className="flex items-center gap-1.5 mb-1 text-xs" style={{ color:C.error }}><AlertCircleIcon size={11}/>Execution failed</div>
          <pre className="whitespace-pre-wrap leading-relaxed" style={{ color:C.error }}>{output.error}</pre>
          <div className="flex items-center gap-2 mt-2 pt-2 text-xs" style={{ borderTop:`1px solid ${RAIL}`, color:C.dim }}>
            <AlertCircleIcon size={9}/>Exit code <span style={{ color:C.error }}>1</span>
            {executionTime && <span className="ml-auto">{executionTime}ms</span>}
          </div>
        </div>
      )}
    </div>
  );
}

function SessionPage() {
  const navigate   = useNavigate();
  const { id }     = useParams();
  const { user }   = useUser();

  // ── Execution state ───────────────────────────────────────────────────────
  const [output, setOutput]               = useState(null);
  const [isRunning, setIsRunning]         = useState(false);
  const [executionTime, setExecTime]      = useState(null);
  const [stdin, setStdin]                 = useState("");
  const [terminalOpen, setTerminalOpen]   = useState(true);
  const [terminalTab, setTerminalTab]     = useState("output");
  const [compilerReady, setCompilerReady] = useState(null);

  // ── Security state ────────────────────────────────────────────────────────
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [passwordError, setPasswordError]           = useState("");
  const [inWaitingRoom, setInWaitingRoom]           = useState(false);
  const [showWaitingHost, setShowWaitingHost]       = useState(false);
  const [joinAttempted, setJoinAttempted]           = useState(false);
  const [showReconnectModal, setShowReconnectModal] = useState(false);
  const [reconnecting, setReconnecting]             = useState(false);

  // ── UI state ──────────────────────────────────────────────────────────────
  const [cursor, setCursor]             = useState({ line:1, col:1 });
  const [isDirty, setIsDirty]           = useState(false);
  const [copied, setCopied]             = useState(false);
  const [inviteLinkCopied, setInviteLinkCopied] = useState(false);
  const [meetingCodeCopied, setMeetingCodeCopied] = useState(false);
  const [sidebarOpen, setSidebarOpen]   = useState(true);
  const [sidebarPanel, setSidebarPanel] = useState("explorer");
  const [langDropdown, setLangDropdown] = useState(false);
  const [langSearch, setLangSearch]     = useState("");
  const [fontSize]                      = useState(14);
  const [editorTheme]                   = useState("vs-dark");
  const [remoteTyping, setRemoteTyping] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [previewOpen, setPreviewOpen]   = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(220);
  const [previewWidth, setPreviewWidth] = useState(400);
  const [terminalHeight, setTerminalHeight] = useState(200);

  // ── File system ───────────────────────────────────────────────────────────
  const fs = useFileSystem("javascript");
  const { activeFile, activeFileId } = fs;
  const code     = activeFile?.code     || "";
  const language = activeFile?.language || "javascript";
  const filename = activeFile?.name     || "main.js";
  const sessionInviteLink = typeof window !== "undefined"
    ? `${window.location.origin}/session/${id}`
    : `/session/${id}`;
  const livePreviewSupported = isPreviewSupported(activeFile, fs.files);
  const livePreviewVisible = previewOpen && livePreviewSupported;
  const filteredLangs = Object.entries(LANGUAGE_DISPLAY).filter(([, l]) =>
    l.name.toLowerCase().includes(langSearch.toLowerCase())
  );

  // ── Session / Stream ──────────────────────────────────────────────────────
  const { data: sessionData, isLoading: loadingSession, refetch } = useSessionById(id);
  const joinSessionMutation       = useJoinSession();
  const endSessionMutation        = useEndSession();
  const leaveSessionMutation      = useLeaveSession();
  const removeParticipantMutation = useRemoveParticipant();
  const updateHostControlsMutation = useUpdateHostControls();

  const session       = sessionData?.session;
  const isHost        = session?.host?.clerkId === user?.id;
  const isParticipant = (session?.participants || []).some(p => p?.clerkId === user?.id);

  const { call, channel, chatClient, isInitializingCall, streamClient, streamError } =
    useStreamClient(session, loadingSession, isHost, isParticipant);

  const prevWaitingCountRef = useRef(0);
  const workspaceRef        = useRef(null);
  const editorRowRef        = useRef(null);
  const editorPaneRef       = useRef(null);
  const editorRef           = useRef(null);
  const runRef              = useRef(null);
  const fileInputRef        = useRef(null);
  const dragStateRef        = useRef(null);
  // Separate ref for the typing indicator debounce timer (fix: was incorrectly set on the ref wrapper)
  const typingTimerRef      = useRef(null);

  // Echo-loop guard: Set of fileIds currently being updated remotely.
  // We mark a fileId before calling fs.updateCode() so that the Monaco onChange
  // for that file knows to skip re-broadcasting.
  const remoteUpdatingFiles = useRef(new Set());
  // Tracks locally-created files that should be broadcast once they exist in state.
  // Map<fileId, codeOverride|null>
  const pendingCreateBroadcastRef = useRef(new Map());

  const [hostControls, setHostControls] = useState(DEFAULT_HOST_CONTROLS);
  const [bulkRemovingParticipants, setBulkRemovingParticipants] = useState(false);

  useEffect(() => {
    setHostControls(normalizeHostControls(session?.hostControls || DEFAULT_HOST_CONTROLS));
  }, [session?.hostControls]);

  const canEdit           = isHost || (!hostControls.lockEditor && isParticipant);
  const canRun            = isHost || (hostControls.participantCanRun && isParticipant);
  const canChangeLanguage = isHost || (!hostControls.lockLanguage && isParticipant);

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const beginResize = (type, event, startValue) => {
    event.preventDefault();
    dragStateRef.current = {
      type,
      startX: event.clientX,
      startY: event.clientY,
      startValue,
    };
    document.body.style.userSelect = "none";
    document.body.style.cursor = type === "terminal" ? "row-resize" : "col-resize";
  };

  const beginSidebarResize = (event) => beginResize("sidebar", event, sidebarWidth);
  const beginPreviewResize = (event) => beginResize("preview", event, previewWidth);
  const beginTerminalResize = (event) => beginResize("terminal", event, terminalHeight);

  useEffect(() => {
    const handleMouseMove = (event) => {
      const drag = dragStateRef.current;
      if (!drag) return;

      if (drag.type === "sidebar") {
        const deltaX = event.clientX - drag.startX;
        const workspaceWidth = workspaceRef.current?.clientWidth || window.innerWidth;
        const maxSidebar = Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH + 20, workspaceWidth - 240));
        setSidebarWidth(clamp(drag.startValue + deltaX, SIDEBAR_MIN_WIDTH, maxSidebar));
        return;
      }

      if (drag.type === "preview") {
        const deltaX = event.clientX - drag.startX;
        const rowWidth = editorRowRef.current?.clientWidth || window.innerWidth;
        const maxPreview = Math.max(PREVIEW_MIN_WIDTH + 20, Math.floor(rowWidth * 0.62));
        setPreviewWidth(clamp(drag.startValue - deltaX, PREVIEW_MIN_WIDTH, maxPreview));
        return;
      }

      if (drag.type === "terminal") {
        const deltaY = event.clientY - drag.startY;
        const paneHeight = editorPaneRef.current?.clientHeight || window.innerHeight;
        const maxTerminal = Math.max(220, Math.floor(paneHeight * 0.7));
        setTerminalHeight(clamp(drag.startValue - deltaY, TERMINAL_MIN_HEIGHT, maxTerminal));
      }
    };

    const handleMouseUp = () => {
      if (!dragStateRef.current) return;
      dragStateRef.current = null;
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
  }, []);

  // ── Compiler status check ─────────────────────────────────────────────────
  useEffect(() => {
    axiosInstance.get("/execute/status")
      .then(r => setCompilerReady(r.data.configured))
      .catch(() => setCompilerReady(false));
  }, []);

  // ── Real-time collaboration via Socket.io (multi-file) ────────────────────
  const userName = user?.fullName || user?.firstName || "Participant";

  const {
    broadcastCode,
    broadcastFileCreate,
    broadcastFileRename,
    broadcastFileDelete,
    broadcastFileSwitch,
    broadcastHostControls,
  } = useCodeCollab({
    sessionId: id,
    userName,

    onCodeUpdate: useCallback((fileId, newCode, newLang, senderName) => {
      remoteUpdatingFiles.current.add(fileId);
      fs.updateCode(fileId, newCode);
      if (newLang) fs.updateLanguage(fileId, newLang);
      setRemoteTyping(senderName || "Someone");
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => setRemoteTyping(null), 2500);
    }, []),

    onSnapshot: useCallback((files, snapshotActiveId) => {
      fs.loadSnapshot({ files, activeFileId: snapshotActiveId });
      toast.success("✨ Synced to current session workspace", { duration: 2000 });
    }, []),

    onFileCreate: useCallback((file) => {
      // Add the file from a remote peer
      fs.setFiles(prev => {
        if (prev.find(f => f.id === file.id)) return prev;
        return [...prev, file];
      });
      toast(`📄 ${file.name} created`, { duration: 2000 });
    }, []),

    onFileRename: useCallback((fileId, newName, newLanguage) => {
      fs.setFiles(prev => prev.map(f =>
        f.id === fileId
          ? { ...f, name: newName, ...(newLanguage ? { language: newLanguage } : {}) }
          : f
      ));
    }, []),

    onFileDelete: useCallback((fileId) => {
      fs.setFiles(prev => {
        if (prev.length <= 1) return prev;
        return prev.filter(f => f.id !== fileId);
      });
    }, []),

    onFileSwitch: useCallback((fileId) => {
      // For session collab we don't force-switch active file on participants —
      // they can look at whichever file they want independently.
    }, []),

    onPeerJoined: useCallback((peerName) => {
      toast(`${peerName} joined the session`, { icon: "👋", duration: 3000 });
    }, []),

    onPeerLeft: useCallback((peerName) => {
      toast(`${peerName} left the session`, { icon: "💨", duration: 2500 });
    }, []),

    onHostControlsUpdate: useCallback((controls) => {
      setHostControls(normalizeHostControls(controls));
    }, []),
  });

  useEffect(() => {
    if (!pendingCreateBroadcastRef.current.size) return;

    for (const [fileId, codeOverride] of pendingCreateBroadcastRef.current.entries()) {
      const file = fs.files.find(f => f.id === fileId);
      if (!file) continue;

      const payload = codeOverride == null ? file : { ...file, code: codeOverride };
      broadcastFileCreate(payload);
      pendingCreateBroadcastRef.current.delete(fileId);
    }
  }, [fs.files, broadcastFileCreate]);

  // ── When host, broadcast full workspace to late-joiners ───────────────────
  const participantCountRef = useRef(0);
  useEffect(() => {
    if (!isHost) return;
    const currentCount = (session?.participants || []).length;
    if (currentCount > participantCountRef.current) {
      participantCountRef.current = currentCount;
      const t = setTimeout(() => {
        // Send full workspace snapshot via Socket.io so late-joiners are in sync.
        // We do this by momentarily touching each file's code to trigger broadcasts.
        fs.files.forEach(f => broadcastCode(f.id, f.code, f.language));
      }, 1500);
      return () => clearTimeout(t);
    }
    participantCountRef.current = currentCount;
  }, [session?.participants?.length, isHost, fs.files, broadcastCode]);

  // ── Import from Playground ────────────────────────────────────────────────
  useEffect(() => {
    const raw = localStorage.getItem(CODE_TRANSFER_KEY);
    if (!raw) return;

    try {
      const payload = JSON.parse(raw);
      const isLegacy = !payload?.target && typeof payload?.code === "string";
      if (!isLegacy && payload?.target !== "session") return;

      const incomingFiles = payload?.workspace?.files;
      const incomingActiveId = payload?.workspace?.activeFileId;
      const incomingCode = isLegacy ? payload.code : payload?.current?.code;
      const incomingLanguage = isLegacy ? payload.language : payload?.current?.language;

      if (Array.isArray(incomingFiles) && incomingFiles.length > 0) {
        fs.loadSnapshot({ files: incomingFiles, activeFileId: incomingActiveId });
      } else {
        if (typeof incomingCode === "string") fs.updateCode(activeFileId, incomingCode);
        if (incomingLanguage && LANGUAGE_VERSIONS[incomingLanguage]) {
          fs.updateLanguage(activeFileId, incomingLanguage);
        }
      }

      localStorage.removeItem(CODE_TRANSFER_KEY);
      toast.success("✨ Code imported from Playground!");
    } catch (error) {
      console.debug("[SessionPage] Playground import skipped:", error?.message || error);
    }
  }, []);

  // ── Auto-join ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!session || !user || loadingSession || isHost || joinAttempted) return;
    setJoinAttempted(true);
    
    // Check if already a participant (reconnect scenario)
    if (isParticipant) {
      setShowReconnectModal(true);
      return;
    }
    
    if (session.passwordEnabled) { setShowPasswordPrompt(true); return; }
    joinSessionMutation.mutate(
      { id, password: undefined },
      {
        onSuccess: (data) => {
          if (data.code === "WAITING") setInWaitingRoom(true);
          else refetch();
        },
        onError: (e) => {
          if (e.response?.data?.code === "PASSWORD_REQUIRED") setShowPasswordPrompt(true);
          else if (e.response?.data?.code === "GEO_RESTRICTED") {
            toast.error("🌍 " + e.response.data.message, { duration: 8000 });
            navigate("/meetings");
          }
        },
      }
    );
  }, [session, user, loadingSession, isHost, isParticipant, joinAttempted, id]);

  const handlePasswordSubmit = (password) => {
    setPasswordError("");
    joinSessionMutation.mutate(
      { id, password },
      {
        onSuccess: (data) => {
          setShowPasswordPrompt(false);
          if (data.code === "WAITING") setInWaitingRoom(true);
          else refetch();
        },
        onError: (e) => {
          const code = e.response?.data?.code;
          if (code === "PASSWORD_WRONG") setPasswordError("Incorrect password. Please try again.");
          else setPasswordError(e.response?.data?.message || "Failed to join");
        },
      }
    );
  };

  // ── Handle reconnection ────────────────────────────────────────────────────
  const handleReconnect = () => {
    setReconnecting(true);
    setShowReconnectModal(false);
    // Just refetch to re-establish the connection with Stream
    refetch().finally(() => setReconnecting(false));
  };

  useEffect(() => {
    if (!session || loadingSession) return;
    if (session.status === "completed") {
      toast("Session ended", { icon: "🏁" });
      navigate("/meetings");
    }
  }, [session, loadingSession, navigate]);

  const waitingCount = (session?.waitingRoom || []).filter(w => w.status === "waiting").length;
  useEffect(() => {
    if (!isHost || !session?.waitingRoomEnabled) return;
    if (waitingCount > prevWaitingCountRef.current) {
      const n = waitingCount - prevWaitingCountRef.current;
      toast(`⏳ ${n} person${n > 1 ? "s" : ""} waiting to join`, { icon:"🔔", duration:6000, id:"waiting-room-notify" });
    }
    prevWaitingCountRef.current = waitingCount;
  }, [waitingCount, isHost, session?.waitingRoomEnabled]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleLanguageChange = (lang) => {
    if (!canChangeLanguage) { toast.error("🔒 Host has locked language selection"); return; }
    const newCode = STARTER_CODE[lang] || "";
    fs.updateLanguage(activeFileId, lang);
    fs.updateCode(activeFileId, newCode);
    broadcastCode(activeFileId, newCode, lang);
    if (lang === "html" || lang === "css") setPreviewOpen(true);
    setOutput(null); setIsDirty(false);
    setLangDropdown(false); setLangSearch("");
  };

  const handleCodeChange = (val) => {
    const v = val || "";
    // If this file is being updated by a remote peer, skip broadcasting
    if (remoteUpdatingFiles.current.has(activeFileId)) {
      remoteUpdatingFiles.current.delete(activeFileId);
      return;
    }
    if (canEdit) {
      fs.updateCode(activeFileId, v);
      setIsDirty(true);
      broadcastCode(activeFileId, v, language);
    }
  };

  const handleNewFile = (lang = null, name = null) => {
    if (!canEdit) { toast.error("🔒 Editor is locked by host"); return; }
    const id = fs.createFile(lang, name);
    pendingCreateBroadcastRef.current.set(id, null);
    setOutput(null);
  };

  const handleRenameFile = (fileId, newName) => {
    fs.renameFile(fileId, newName);
    // Compute what the new language would be after rename
    const ext = newName.split(".").pop()?.toLowerCase();
    const entry = Object.entries(LANGUAGE_VERSIONS).find(([, v]) => v.ext === ext);
    const newLang = entry?.[0] || null;
    broadcastFileRename(fileId, newName, newLang);
  };

  const handleDeleteFile = (fileId) => {
    if (fs.files.length <= 1) { toast.error("Can't delete the last file"); return; }
    fs.deleteFile(fileId);
    broadcastFileDelete(fileId);
    setOutput(null);
  };

  const handleSwitchFile = (fileId) => {
    fs.switchFile(fileId);
    broadcastFileSwitch(fileId);
    setOutput(null);
    setIsDirty(false);
  };

  const handleRunCode = useCallback(async () => {
    if (!canRun) { toast.error("🚫 Host has restricted code execution"); return; }
    setIsRunning(true); setOutput(null); setTerminalOpen(true); setTerminalTab("output");
    const t0 = Date.now();
    try {
      const result = await executeCode(language, code, stdin);
      setExecTime(Date.now() - t0);
      setOutput(result);
    } finally { setIsRunning(false); }
  }, [language, code, stdin, canRun]);

  useEffect(() => { runRef.current = handleRunCode; }, [handleRunCode]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true); toast.success("Copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy code to clipboard");
    }
  };

  const handleCopyInviteLink = async () => {
    if (!sessionInviteLink) return;
    try {
      await navigator.clipboard.writeText(sessionInviteLink);
      setInviteLinkCopied(true);
      toast.success("Invite link copied");
      setTimeout(() => setInviteLinkCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy invite link");
    }
  };

  const handleCopyMeetingCode = async () => {
    if (!session?.meetingCode) {
      toast.error("Meeting code is unavailable");
      return;
    }
    try {
      await navigator.clipboard.writeText(session.meetingCode);
      setMeetingCodeCopied(true);
      toast.success("Meeting code copied");
      setTimeout(() => setMeetingCodeCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy meeting code");
    }
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type:"text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url); toast.success(`Downloaded ${filename}`);
  };

  const handleUpload = (e) => {
    const file = e.target.files[0]; if (!file) return;
    if (!canEdit) { toast.error("🔒 Editor is locked by host"); return; }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = typeof ev.target.result === "string" ? ev.target.result : String(ev.target.result ?? "");
      const fileExt = file.name.split(".").pop();
      const langEntry = Object.entries(LANGUAGE_VERSIONS).find(([, v]) => v.ext === fileExt);
      const lang = langEntry?.[0] || language;
      const newId = fs.createFile(lang, file.name);
      fs.updateCode(newId, content);
      pendingCreateBroadcastRef.current.set(newId, content);
      if (lang === "html" || lang === "css") setPreviewOpen(true);
      setIsDirty(false); toast.success(`Uploaded ${file.name}`);
    };
    reader.readAsText(file); e.target.value = "";
  };

  const handleFormat = useCallback(() => {
    editorRef.current?.getAction("editor.action.formatDocument")?.run();
  }, []);

  const handleSaveLocally = useCallback(() => {
    const saves = JSON.parse(localStorage.getItem("codesuu_saves") || "[]");
    saves.unshift({ id:Date.now(), code, language, name:`${session?.problem||"Session"} · ${filename}`, timestamp:Date.now() });
    localStorage.setItem("codesuu_saves", JSON.stringify(saves.slice(0,20)));
    setIsDirty(false); toast.success("Snippet saved!");
  }, [code, language, filename, session?.problem]);

  const handleExportToPlayground = () => {
    localStorage.setItem(CODE_TRANSFER_KEY, JSON.stringify({
      source: "session",
      target: "playground",
      timestamp: Date.now(),
      current: { code, language, name: filename },
      workspace: { files: fs.files, activeFileId },
    }));
    toast.success("📤 Exported → opening Playground…");
    setTimeout(() => window.open("/playground", "_blank"), 800);
  };

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor;
    editor.onDidChangeCursorPosition(e => setCursor({ line:e.position.lineNumber, col:e.position.column }));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current?.());
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => handleSaveLocally());
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyN, () => handleNewFile());
  };

  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey||e.metaKey) && e.key==="Enter") { e.preventDefault(); handleRunCode(); }
      if ((e.ctrlKey||e.metaKey) && e.key==="s")     { e.preventDefault(); handleSaveLocally(); }
      if ((e.ctrlKey||e.metaKey) && e.key==="n")     { e.preventDefault(); handleNewFile(); }
      if ((e.ctrlKey||e.metaKey) && e.shiftKey && e.key==="F") { e.preventDefault(); handleFormat(); }
      if (e.key==="Escape") { setShowSettings(false); setLangDropdown(false); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleRunCode, handleSaveLocally, handleFormat]);

  const handleEndSession = () => {
    if (window.confirm("End this meeting? All participants will be disconnected.")) {
      endSessionMutation.mutate(id, { onSuccess: () => navigate("/meetings") });
    }
  };

  const handleLeaveSession = () => {
    if (window.confirm("Leave this meeting? You can rejoin later from Meetings.")) {
      leaveSessionMutation.mutate(id, { 
        onSuccess: () => {
          toast.success("Left the meeting. You can rejoin anytime!", { duration: 5000 });
          navigate("/meetings");
        }
      });
    }
  };

  const handleRemoveParticipant = (participantId, participantName = "this participant") => {
    if (!isHost || !participantId) return;
    if (removeParticipantMutation.isPending) return;
    if (!window.confirm(`Remove ${participantName} from this meeting?`)) return;
    removeParticipantMutation.mutate({ sessionId: id, participantId });
  };

  const handleRemoveAllParticipants = async () => {
    if (!isHost) return;
    const targets = session?.participants || [];
    if (!targets.length) {
      toast("No participants to remove", { icon: "ℹ️" });
      return;
    }

    if (!window.confirm(`Remove all ${targets.length} participant${targets.length > 1 ? "s" : ""} from this meeting?`)) return;

    setBulkRemovingParticipants(true);
    try {
      const results = await Promise.allSettled(
        targets.map((p) => sessionApi.removeParticipant(id, p.clerkId))
      );
      const failed = results.filter((r) => r.status === "rejected").length;

      if (failed === 0) {
        toast.success("All participants were removed");
      } else {
        toast.error(`Removed ${targets.length - failed}/${targets.length}. Please retry for remaining participants.`);
      }

      refetch();
    } finally {
      setBulkRemovingParticipants(false);
    }
  };

  const toggleHostControl = (key) => {
    if (!isHost) return;
    if (updateHostControlsMutation.isPending) return;

    const previous = { ...hostControls };
    const updated = { ...hostControls, [key]: !hostControls[key] };
    const labels = {
      lockEditor: "Editor lock",
      participantCanRun: "Run access",
      shareOutput: "Output sharing",
      lockLanguage: "Language lock",
    };

    setHostControls(updated);
    broadcastHostControls(updated);

    updateHostControlsMutation.mutate(
      { sessionId: id, hostControls: { [key]: updated[key] } },
      {
        onSuccess: () => {
          toast.success(`${labels[key]} ${updated[key] ? "enabled" : "disabled"}`);
        },
        onError: () => {
          setHostControls(previous);
          broadcastHostControls(previous);
        },
      }
    );
  };

  // ── Password prompt ───────────────────────────────────────────────────────
  if (showPasswordPrompt) {
    return (
      <>
        <div className="h-screen flex flex-col items-center justify-center gap-6 pt-14" style={{ background:BG }}>
          <Navbar />
          <PasswordPrompt
            sessionName={session?.problem || "Meeting"}
            onSubmit={handlePasswordSubmit}
            onCancel={() => navigate("/meetings")}
            isLoading={joinSessionMutation.isPending}
            error={passwordError}
          />
        </div>
      </>
    );
  }

  // ── Waiting room ──────────────────────────────────────────────────────────
  if (inWaitingRoom && !isParticipant && !isHost) {
    return (
      <>
        <Navbar />
        <WaitingRoomLobby
          session={{ ...session, _currentUserClerkId: user?.id }}
          onAdmitted={() => { setInWaitingRoom(false); refetch(); }}
          onDenied={() => navigate("/meetings")}
        />
      </>
    );
  }

  // ── Reconnect modal (if already a participant) ──────────────────────────────
  if (showReconnectModal) {
    return (
      <>
        <Navbar />
        <div className="h-screen flex items-center justify-center" style={{ background:BG }}>
          <div className="card bg-base-100 w-full max-w-sm shadow-xl border border-base-300">
            <div className="card-body">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background:ACCENT+"22" }}>
                  <VideoIcon size={24} style={{ color:ACCENT }} />
                </div>
                <div>
                  <h2 className="card-title text-lg">Rejoin Session?</h2>
                  <p style={{ color:MUTED, fontSize:12 }}>You were already in this meeting</p>
                </div>
              </div>
              
              <p style={{ color:MUTED, fontSize:13, marginBottom:16 }}>
                It looks like you disconnected from <strong>{session?.problem}</strong>. Rejoin now to continue collaborating!
              </p>

              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => navigate("/meetings")}
                  className="btn btn-ghost btn-sm"
                  disabled={reconnecting}
                >
                  Back to Meetings
                </button>
                <button
                  onClick={handleReconnect}
                  className="btn btn-primary btn-sm"
                  disabled={reconnecting}
                >
                  {reconnecting ? (
                    <>
                      <Loader2Icon size={14} className="animate-spin" />
                      Reconnecting...
                    </>
                  ) : (
                    <>
                      <VideoIcon size={14} />
                      Rejoin Now
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden pt-14"
      style={{ background:BG, color:TEXT, fontFamily:"'JetBrains Mono','Fira Code',Consolas,monospace" }}>
      <Navbar />

      {/* ── Session header bar ──────────────────────────────────────────── */}
      <div className="flex items-center px-4 py-2 gap-3 flex-wrap shrink-0"
        style={{
          background: `linear-gradient(120deg, ${PANEL} 0%, #172335 58%, #151b25 100%)`,
          borderBottom: `1px solid ${BORDER}`,
          boxShadow: "inset 0 -1px 0 rgba(255,255,255,0.02)",
          minHeight: 50,
        }}>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full animate-pulse" style={{ background:GREEN }} />
          <div className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{ background:"linear-gradient(135deg,#388bfd,#a142f4)" }}>
            <VideoIcon size={14} className="text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm" style={{ color:TEXT }}>{session?.problem || "Loading…"}</span>
              {session?.meetingCode && (
                <code style={{ color:MUTED, fontSize:10, background:RAIL, padding:"1px 5px", borderRadius:3 }}>{session.meetingCode}</code>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs" style={{ color:MUTED }}>
              <CrownIcon size={10} style={{ color:"#d29922" }} />
              <span>{session?.host?.name || "Host"}</span>
              <span>·</span>
              <UsersIcon size={10} />
              <span>{1 + (session?.participants?.length || 0)}/{session?.maxParticipants || 2}</span>
              <span>·</span>
              <FileIcon size={10} />
              <span>{fs.files.length} file{fs.files.length !== 1 ? "s" : ""}</span>
              {isHost && <span className="px-1.5 py-0.5 rounded text-xs font-semibold" style={{ background:"#d2992233", color:"#d29922" }}>HOST</span>}
              {isParticipant && !isHost && <span className="px-1.5 py-0.5 rounded text-xs" style={{ background:ACCENT+"22", color:ACCENT }}>PARTICIPANT</span>}
            </div>
          </div>
        </div>

        <div className="flex-1" />

        <div className="flex items-center gap-2">
          {session?.e2eEnabled && (
            <E2EBadge sessionId={id} encryptionSalt={session?.encryptionSalt} enabled={session?.e2eEnabled} />
          )}
          <button
            onClick={handleCopyInviteLink}
            className="flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full transition hover:bg-white/10"
            style={{
              background: inviteLinkCopied ? `${GREEN}22` : ACCENT+"20",
              color: inviteLinkCopied ? GREEN : ACCENT,
              border: `1px solid ${inviteLinkCopied ? `${GREEN}44` : `${ACCENT}35`}`,
            }}
            title="Copy shareable meeting link"
          >
            {inviteLinkCopied ? <CheckIcon size={10} /> : <LinkIcon size={10} />}
            {inviteLinkCopied ? "Link copied" : "Copy Link"}
          </button>
          {session?.meetingCode && (
            <button
              onClick={handleCopyMeetingCode}
              className="flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full transition hover:bg-white/10"
              style={{
                background: meetingCodeCopied ? `${GREEN}22` : RAIL,
                color: meetingCodeCopied ? GREEN : MUTED,
                border: `1px solid ${meetingCodeCopied ? `${GREEN}44` : BORDER}`,
              }}
              title="Copy meeting code"
            >
              {meetingCodeCopied ? <CheckIcon size={10} /> : <HashIcon size={10} />}
              {meetingCodeCopied ? "Code copied" : "Copy Code"}
            </button>
          )}
          {session?.passwordEnabled && (
            <div className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full"
              style={{ background:"#d2992220", color:"#d29922", border:"1px solid #d2992230" }}>
              <LockIcon size={10} />Password
            </div>
          )}
          {session?.waitingRoomEnabled && isHost && (
            <button onClick={() => setShowWaitingHost(v => !v)}
              className="flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full transition"
              style={{ background:showWaitingHost ? ACCENT+"33" : ACCENT+"20", color:ACCENT, border:`1px solid ${ACCENT}30` }}>
              <ClockIcon size={10} />
              Waiting Room
              {waitingCount > 0 && (
                <span className="size-4 rounded-full flex items-center justify-center font-bold"
                  style={{ background:RED, color:"white", fontSize:9 }}>{waitingCount}</span>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full"
            style={{ background: hostControls.lockEditor ? "#d2992222" : "#3fb95022", color: hostControls.lockEditor ? "#d29922" : GREEN, border: `1px solid ${hostControls.lockEditor ? "#d2992244" : "#3fb95044"}` }}>
            <LockIcon size={10} />
            {hostControls.lockEditor ? "Editor locked" : "Editor open"}
          </div>
          <div className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full"
            style={{ background: hostControls.participantCanRun ? "#3fb95022" : "#f8514922", color: hostControls.participantCanRun ? GREEN : RED, border: `1px solid ${hostControls.participantCanRun ? "#3fb95044" : "#f8514944"}` }}>
            <PlayIcon size={10} />
            {hostControls.participantCanRun ? "Run allowed" : "Run blocked"}
          </div>
          <div className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full"
            style={{ background: hostControls.lockLanguage ? "#d2992222" : "#58a6ff22", color: hostControls.lockLanguage ? "#d29922" : "#58a6ff", border: `1px solid ${hostControls.lockLanguage ? "#d2992244" : "#58a6ff44"}` }}>
            <ShieldIcon size={10} />
            {hostControls.lockLanguage ? "Language locked" : "Language free"}
          </div>
          {updateHostControlsMutation.isPending && (
            <span className="text-xs px-2 py-0.5 rounded-full" style={{ background:RAIL, color:MUTED, border:`1px solid ${BORDER}` }}>
              Syncing controls...
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button onClick={handleExportToPlayground}
            className="flex items-center gap-1.5 px-2 py-1 rounded text-xs hover:bg-white/10 transition"
            style={{ color:"#a78bfa", border:"1px solid #7c3aed44" }}>
            <FlaskConicalIcon size={11} />→ Playground
          </button>
          {isHost && session?.status === "active" && (
            <button onClick={handleEndSession} disabled={endSessionMutation.isPending}
              className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold"
              style={{ background:RED, color:"white" }}>
              {endSessionMutation.isPending ? <Loader2Icon size={12} className="animate-spin" /> : <LogOutIcon size={12} />}
              End Meeting
            </button>
          )}
          {isParticipant && !isHost && session?.status === "active" && (
            <button onClick={handleLeaveSession} disabled={leaveSessionMutation.isPending}
              className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold"
              style={{ background:RAIL, color:TEXT, border:`1px solid ${BORDER}` }}>
              {leaveSessionMutation.isPending ? <Loader2Icon size={12} className="animate-spin" /> : <LogOutIcon size={12} />}
              Leave
            </button>
          )}
        </div>
      </div>

      {/* ── Host waiting room panel ──────────────────────────────────────── */}
      {showWaitingHost && isHost && session?.waitingRoomEnabled && (
        <div style={{ background:"#0d1b2a", borderBottom:`1px solid ${ACCENT}30`, padding:"10px 16px" }}>
          <WaitingRoomHost session={session} onUpdate={refetch} />
        </div>
      )}

      {/* ── Main content ──────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-hidden">
        <PanelGroup direction="horizontal">

          {/* ── LEFT: Editor workspace ─────────────────────────────────── */}
          <Panel defaultSize={58} minSize={30}>
            <div ref={workspaceRef} className="h-full flex overflow-hidden">

              {/* Activity bar */}
              <div className="flex flex-col items-center py-2 gap-1 shrink-0"
                style={{ width:40, background:PANEL, borderRight:`1px solid ${BORDER}` }}>
                {[
                  { icon:FileIcon, id:"explorer", title:"Explorer (Files)" },
                  { icon:UsersIcon, id:"collab",  title:"Collaborators" },
                ].map(({ icon:Icon, id:panelId, title }) => {
                  const active = sidebarOpen && sidebarPanel === panelId;
                  return (
                    <button key={panelId} title={title}
                      onClick={() => { if (sidebarPanel===panelId && sidebarOpen) setSidebarOpen(false); else { setSidebarPanel(panelId); setSidebarOpen(true); } }}
                      className="p-1.5 rounded transition"
                      style={{ borderLeft:active?`2px solid ${TEXT}`:"2px solid transparent", color:active?TEXT:MUTED }}>
                      <Icon size={18} />
                    </button>
                  );
                })}
                <div className="flex-1" />
                <button title="Settings" onClick={() => setShowSettings(s => !s)}
                  className="p-1.5 rounded hover:bg-white/10 transition" style={{ color:MUTED }}>
                  <SettingsIcon size={18} />
                </button>
              </div>

              {/* Sidebar */}
              {sidebarOpen && (
                <div className="flex flex-col shrink-0 overflow-hidden"
                  style={{ width:sidebarWidth, background:PANEL, borderRight:`1px solid ${BORDER}` }}>

                  {sidebarPanel === "explorer" && (
                    <>
                      <div className="px-3 py-2 flex items-center justify-between shrink-0"
                        style={{ borderBottom:`1px solid ${BORDER}` }}>
                        <span className="text-xs font-semibold tracking-widest uppercase" style={{ color:MUTED }}>Explorer</span>
                        {canEdit && (
                          <button onClick={() => handleNewFile()} title="New File (Ctrl+N)"
                            className="p-0.5 rounded hover:bg-white/10 transition" style={{ color:MUTED }}>
                            <PlusIcon size={14} />
                          </button>
                        )}
                      </div>

                      {/* Language picker */}
                      <div className="px-3 py-2 shrink-0" style={{ borderBottom:`1px solid ${BORDER}` }}>
                        <div className="text-xs mb-1.5" style={{ color:MUTED }}>Language</div>
                        <div className="relative">
                          <button onClick={() => canChangeLanguage ? setLangDropdown(v => !v) : toast.error("🔒 Host has locked language selection")}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs transition"
                            style={{ background:RAIL, border:`1px solid ${BORDER}`, color:TEXT, opacity:canChangeLanguage?1:0.6 }}>
                            <FileTypeBadge lang={language} />
                            <span className="flex-1 text-left">{LANGUAGE_DISPLAY[language]?.name}</span>
                            <ChevronDownIcon size={11} style={{ color:MUTED }} />
                          </button>
                          {langDropdown && (
                            <div className="absolute left-0 right-0 top-full mt-1 rounded-lg overflow-hidden shadow-2xl z-50"
                              style={{ background:PANEL, border:`1px solid ${BORDER}`, maxHeight:220, overflowY:"auto" }}>
                              <div className="px-2 py-1.5 sticky top-0" style={{ background:PANEL, borderBottom:`1px solid ${BORDER}` }}>
                                <div className="flex items-center gap-1.5 px-2 py-1 rounded" style={{ background:RAIL, border:`1px solid ${BORDER}` }}>
                                  <SearchIcon size={10} style={{ color:MUTED }} />
                                  <input autoFocus value={langSearch} onChange={e => setLangSearch(e.target.value)}
                                    placeholder="Search…" className="flex-1 bg-transparent outline-none text-xs" style={{ color:TEXT }} />
                                </div>
                              </div>
                              {filteredLangs.map(([key, lang]) => (
                                <button key={key} onClick={() => handleLanguageChange(key)}
                                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs transition hover:bg-white/5"
                                  style={{ color:language===key?ACCENT:TEXT, background:language===key?ACCENT+"18":"transparent" }}>
                                  <span>{lang.icon}</span>
                                  <span>{lang.name}</span>
                                  <span className="ml-auto" style={{ color:MUTED }}>{LANGUAGE_VERSIONS[key]?.version}</span>
                                </button>
                              ))}
                              {filteredLangs.length===0 && <div className="px-3 py-4 text-xs text-center" style={{ color:MUTED }}>No results</div>}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* File explorer */}
                      <div className="flex-1 overflow-y-auto">
                        <div className="py-1">
                          <div className="px-3 py-1 text-xs font-semibold uppercase tracking-widest flex items-center" style={{ color:MUTED }}>
                            <FolderOpenIcon size={11} className="mr-1.5" />SESSION
                          </div>
                          <FileExplorer
                            files={fs.files}
                            activeFileId={activeFileId}
                            onSelect={handleSwitchFile}
                            onNew={handleNewFile}
                            onRename={handleRenameFile}
                            onDelete={handleDeleteFile}
                            onDuplicate={fs.duplicateFile}
                            theme={T}
                            canEdit={canEdit}
                            label="Open Files"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {sidebarPanel === "collab" && (
                    <>
                      <div className="px-3 py-2 shrink-0" style={{ borderBottom:`1px solid ${BORDER}` }}>
                        <span className="text-xs font-semibold tracking-widest uppercase" style={{ color:MUTED }}>Collaborators</span>
                      </div>
                      <div className="flex-1 overflow-y-auto p-3 space-y-2">
                        {/* Host */}
                        {session?.host && (
                          <div className="flex items-center gap-2 px-2 py-1.5 rounded" style={{ background:RAIL }}>
                            {session.host.profileImage
                              ? <img src={session.host.profileImage} className="w-6 h-6 rounded-full" alt="" />
                              : <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold" style={{ background:ACCENT+"33", color:ACCENT }}>{session.host.name?.[0]}</div>}
                            <div className="flex-1 min-w-0">
                              <div className="text-xs truncate" style={{ color:TEXT }}>{session.host.name}</div>
                            </div>
                            <span className="text-xs px-1.5 py-0.5 rounded" style={{ background:"#d2992233", color:"#d29922" }}>HOST</span>
                          </div>
                        )}
                        {/* Participants */}
                        {(session?.participants || []).map(p => (
                          <div key={p.clerkId} className="flex items-center gap-2 px-2 py-1.5 rounded" style={{ background:RAIL }}>
                            {p.profileImage
                              ? <img src={p.profileImage} className="w-6 h-6 rounded-full" alt="" />
                              : <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold" style={{ background:GREEN+"33", color:GREEN }}>{p.name?.[0]}</div>}
                            <div className="flex-1 min-w-0">
                              <div className="text-xs truncate" style={{ color:TEXT }}>{p.name}</div>
                            </div>
                            {isHost && (
                              <button
                                onClick={() => handleRemoveParticipant(p.clerkId, p.name || "this participant")}
                                disabled={removeParticipantMutation.isPending}
                                className="p-0.5 rounded hover:bg-white/10 transition"
                                style={{ opacity: removeParticipantMutation.isPending ? 0.45 : 1 }}
                                title="Remove">
                                <XIcon size={11} style={{ color:RED }} />
                              </button>
                            )}
                          </div>
                        ))}
                        {(session?.participants || []).length === 0 && (
                          <div className="text-xs px-2" style={{ color:MUTED }}>No participants yet.</div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {sidebarOpen && (
                <div
                  onMouseDown={beginSidebarResize}
                  className="w-1.5 shrink-0 cursor-col-resize transition-colors hover:bg-blue-500/45"
                  style={{ background:BORDER }}
                  title="Drag to resize sidebar"
                />
              )}

              {/* Editor main area */}
              <div ref={editorPaneRef} className="flex flex-col flex-1 overflow-hidden">

                {/* FileTabs */}
                <FileTabs
                  files={fs.files}
                  activeFileId={activeFileId}
                  onSelect={handleSwitchFile}
                  onNew={() => handleNewFile()}
                  onClose={handleDeleteFile}
                  onRename={handleRenameFile}
                  onDuplicate={fs.duplicateFile}
                  canEdit={canEdit}
                  theme={T}
                >
                  {/* Right-side toolbar */}
                  <div className="flex items-center gap-0.5 px-2 shrink-0">
                    {/* Host Controls strip */}
                    {isHost && (
                      <div className="flex items-center gap-1 mr-1">
                        <ShieldIcon size={11} style={{ color:"#d29922" }} />
                        {[
                          { key:"lockEditor",       label:"Editor", icon:hostControls.lockEditor?LockIcon:UnlockIcon, active:hostControls.lockEditor,       ac:"#d29922" },
                          { key:"participantCanRun",label:"Run",    icon:PlayIcon,  active:hostControls.participantCanRun, ac:GREEN },
                          { key:"lockLanguage",     label:"Lang",   icon:LockIcon,  active:hostControls.lockLanguage,     ac:"#d29922" },
                        ].map(({ key, label, icon:Icon, active, ac }) => (
                          <button
                            key={key}
                            onClick={() => toggleHostControl(key)}
                            disabled={updateHostControlsMutation.isPending}
                            title={label}
                            className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs transition"
                            style={{
                              background:active?ac+"22":RAIL,
                              color:active?ac:MUTED,
                              border:`1px solid ${active?ac+"44":BORDER}`,
                              opacity:updateHostControlsMutation.isPending ? 0.55 : 1,
                            }}>
                            <Icon size={9} />{label}
                          </button>
                        ))}
                      </div>
                    )}
                    <div style={{ width:1, height:16, background:BORDER, margin:"0 2px" }} />
                    <button onClick={handleFormat} title="Format" className="p-1.5 rounded hover:bg-white/10 transition" style={{ color:MUTED }}><AlignLeftIcon size={12} /></button>
                    <button onClick={handleCopy} title="Copy" className="p-1.5 rounded hover:bg-white/10 transition" style={{ color:copied?GREEN:MUTED }}>
                      {copied ? <CheckIcon size={12}/> : <CopyIcon size={12}/>}
                    </button>
                    <button onClick={handleSaveLocally} title="Save (Ctrl+S)" className="p-1.5 rounded hover:bg-white/10 transition" style={{ color:isDirty?"#d29922":MUTED }}><SaveIcon size={12}/></button>
                    <button onClick={handleDownload} title="Download" className="p-1.5 rounded hover:bg-white/10 transition" style={{ color:MUTED }}><DownloadIcon size={12}/></button>
                    <button onClick={() => fileInputRef.current?.click()} disabled={!canEdit} title="Upload file" className="p-1.5 rounded hover:bg-white/10 transition" style={{ color:MUTED, opacity:canEdit?1:0.4 }}><UploadIcon size={12}/></button>
                    <button onClick={() => setPreviewOpen(v => !v)} title="Toggle Live Preview" className="p-1.5 rounded hover:bg-white/10 transition"
                      style={{ color:livePreviewVisible ? ACCENT : MUTED, opacity:livePreviewSupported ? 1 : 0.55 }}><EyeIcon size={12} /></button>
                    <div style={{ width:1, height:16, background:BORDER, margin:"0 2px" }} />
                    <button onClick={handleRunCode} disabled={isRunning || !canRun}
                      className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold transition ml-1"
                      style={{ background:(isRunning||!canRun)?`${GREEN}33`:GREEN, color:(isRunning||!canRun)?GREEN:"#000", border:`1px solid ${(isRunning||!canRun)?GREEN+"44":"transparent"}`, minWidth:64 }}>
                      {isRunning ? <><Loader2Icon size={11} className="animate-spin"/>Running</> : <><PlayIcon size={11}/>Run</>}
                    </button>
                  </div>
                </FileTabs>

                {/* Compiler not configured warning */}
                {compilerReady === false && (
                  <div className="flex items-center gap-2 px-3 py-1.5 text-xs shrink-0 flex-wrap"
                    style={{ background:"#3b1f00", borderBottom:"1px solid #d2990044", color:"#f0a830" }}>
                    <span>⚠️ <strong>Compiler not configured</strong> — set</span>
                    <code style={{ background:"#2a1500", padding:"1px 5px", borderRadius:3 }}>ONECOMPILER_API_KEY</code>
                    <span>in <code style={{ background:"#2a1500", padding:"1px 4px", borderRadius:3 }}>backend/.env</code></span>
                    <a href="https://rapidapi.com/onecompiler-onecompiler-default/api/onecompiler-apis"
                      target="_blank" rel="noopener noreferrer" className="underline ml-auto">Get free key →</a>
                  </div>
                )}

                {/* Breadcrumb + remote typing indicator */}
                <div className="flex items-center gap-1 px-3 text-xs shrink-0"
                  style={{ background:BG, borderBottom:`1px solid ${BORDER}`, height:22, color:MUTED }}>
                  <span>session</span>
                  <ChevronRightIcon size={10} />
                  <span style={{ color:TEXT }}>{filename}</span>
                  <span>—</span>
                  <span>Ln {cursor.line}, Col {cursor.col}</span>
                  {isDirty && <span style={{ color:"#d29922", marginLeft:4 }}>●</span>}
                  {!canEdit && <span className="flex items-center gap-1 ml-2" style={{ color:"#d29922" }}><LockIcon size={9}/>Read-only</span>}
                  {!canRun && <span className="flex items-center gap-1 ml-2" style={{ color:RED }}><PlayIcon size={9}/>Run restricted</span>}
                  {!canChangeLanguage && <span className="flex items-center gap-1 ml-2" style={{ color:"#d29922" }}><ShieldIcon size={9}/>Language locked</span>}
                  {remoteTyping && (
                    <span className="ml-auto flex items-center gap-1.5" style={{ color:GREEN, fontSize:11 }}>
                      {[0,1,2].map(i => (
                        <span key={i} className="inline-block w-1 h-1 rounded-full animate-bounce"
                          style={{ background:GREEN, animationDelay:`${i*0.15}s` }} />
                      ))}
                      {remoteTyping} is editing…
                    </span>
                  )}
                </div>

                {/* Monaco Editor */}
                <div ref={editorRowRef} className="flex-1 overflow-hidden flex">
                  <div className="flex-1 min-w-0">
                    <Editor
                      key={activeFileId}
                      height="100%"
                      language={LANGUAGE_DISPLAY[language]?.monacoLang || "plaintext"}
                      value={code}
                      onChange={handleCodeChange}
                      theme={editorTheme}
                      onMount={handleEditorMount}
                      options={{
                        fontSize, fontFamily:"'JetBrains Mono','Fira Code',Consolas,monospace",
                        lineNumbers:"on", scrollBeyondLastLine:false, automaticLayout:true,
                        minimap:{ enabled:false }, wordWrap:"on", tabSize:2,
                        readOnly:!canEdit, folding:true,
                        quickSuggestions:{ other:true, comments:false, strings:false },
                        suggest:{ showKeywords:true }, cursorBlinking:"smooth",
                        cursorSmoothCaretAnimation:"on", smoothScrolling:true,
                        bracketPairColorization:{ enabled:true }, guides:{ bracketPairs:true },
                        padding:{ top:10, bottom:10 }, lineHeight:1.6, letterSpacing:0.2,
                        fontLigatures:true, formatOnPaste:true, formatOnType:true,
                        renderLineHighlight:"gutter",
                      }}
                    />
                  </div>

                  {livePreviewVisible && (
                    <>
                      <div
                        onMouseDown={beginPreviewResize}
                        className="w-1.5 shrink-0 cursor-col-resize transition-colors hover:bg-blue-500/45"
                        style={{ background:BORDER }}
                        title="Drag to resize live preview"
                      />
                      <div className="shrink-0" style={{ width:previewWidth }}>
                        <LivePreviewPane files={fs.files} activeFileId={activeFileId} theme={T} />
                      </div>
                    </>
                  )}
                </div>

                {/* Terminal */}
                {terminalOpen && (
                  <>
                    <div
                      onMouseDown={beginTerminalResize}
                      className="h-1.5 shrink-0 cursor-row-resize transition-colors hover:bg-blue-500/45"
                      style={{ background:BORDER }}
                      title="Drag to resize output bar"
                    />
                    <div style={{ height:terminalHeight, background:"#0d1117", borderTop:`1px solid ${BORDER}` }} className="flex flex-col shrink-0">
                      <div className="flex items-center shrink-0"
                        style={{ background:PANEL, borderBottom:`1px solid ${BORDER}`, height:30 }}>
                        {[
                          { id:"output", icon:TerminalIcon, label:"Output", ok:output?.success },
                          { id:"stdin",  icon:KeyboardIcon,  label:"Stdin" },
                        ].map(({ id:tid, icon:Icon, label, ok }) => (
                          <button key={tid} onClick={() => setTerminalTab(tid)}
                            className="flex items-center gap-1.5 px-4 h-full text-xs border-r transition"
                            style={{ borderColor:BORDER, color:terminalTab===tid?TEXT:MUTED,
                              background:terminalTab===tid?"#0d1117":"transparent",
                              borderTop:terminalTab===tid?`1px solid ${ACCENT}`:"1px solid transparent" }}>
                            <Icon size={10}/>{label}
                            {ok===true  && <span style={{ color:GREEN, marginLeft:3 }}>✓</span>}
                            {ok===false && <span style={{ color:RED,   marginLeft:3 }}>✗</span>}
                            {tid==="output" && output && executionTime!=null && (
                              <span className="ml-1" style={{ color:MUTED }}>{executionTime}ms</span>
                            )}
                          </button>
                        ))}
                        <div className="flex-1" />
                        <div className="flex items-center gap-1.5 px-3">
                          {output && <button onClick={() => setOutput(null)} title="Clear"><XIcon size={10} style={{ color:MUTED }}/></button>}
                          <button onClick={isRunning?undefined:handleRunCode} disabled={isRunning} title="Re-run">
                            {isRunning ? <Loader2Icon size={10} className="animate-spin" style={{ color:GREEN }}/> : <RefreshCwIcon size={10} style={{ color:MUTED }}/>}
                          </button>
                          <button onClick={() => setTerminalOpen(false)}><XIcon size={10} style={{ color:MUTED }}/></button>
                        </div>
                      </div>
                      <div className="flex-1 overflow-auto p-3">
                        {terminalTab === "stdin" ? (
                          <textarea className="w-full h-full bg-transparent outline-none resize-none text-xs"
                            style={{ color:TEXT, caretColor:ACCENT, fontFamily:"inherit" }}
                            placeholder="Enter stdin input…" value={stdin} onChange={e => setStdin(e.target.value)} />
                        ) : (
                          <TerminalOutput output={output} isRunning={isRunning} executionTime={executionTime} filename={filename} />
                        )}
                      </div>
                    </div>
                  </>
                )}

                {/* Status bar */}
                <div className="flex items-center px-3 text-xs select-none justify-between shrink-0"
                  style={{ background:ACCENT, height:20, color:"#fff" }}>
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1"><GitBranchIcon size={10}/>session/{id?.slice(-6)}</span>
                    {session?.e2eEnabled && <span className="flex items-center gap-1"><ShieldCheckIcon size={10}/>E2E</span>}
                    <span>{fs.files.length} file{fs.files.length!==1?"s":""}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span>Ln {cursor.line}</span>
                    <button onClick={() => setTerminalOpen(t => !t)} className="hover:bg-white/20 px-1 rounded flex items-center gap-1">
                      <TerminalIcon size={10}/>Terminal
                    </button>
                    <button onClick={() => setPreviewOpen(v => !v)} className="hover:bg-white/20 px-1 rounded flex items-center gap-1"
                      style={{ opacity:livePreviewSupported ? 1 : 0.7 }}>
                      <EyeIcon size={10}/>Preview
                    </button>
                    <span>{LANGUAGE_DISPLAY[language]?.name}</span>
                  </div>
                </div>
              </div>
            </div>
          </Panel>

          <PanelResizeHandle className="w-1.5 hover:bg-blue-500/50 transition-colors cursor-col-resize" style={{ background:BORDER }} />

          {/* ── RIGHT: Video + Chat ─────────────────────────────────────── */}
          <Panel defaultSize={42} minSize={28}>
            <div className="h-full p-2" style={{ background:"#0d1117" }}>
              {isInitializingCall ? (
                <div className="h-full flex items-center justify-center rounded-2xl" style={{ background:PANEL }}>
                  <div className="text-center">
                    <div className="relative w-14 h-14 mx-auto mb-3">
                      <div className="absolute inset-0 rounded-full animate-ping opacity-30" style={{ background:ACCENT }} />
                      <div className="relative w-14 h-14 rounded-full flex items-center justify-center" style={{ background:RAIL }}>
                        <VideoIcon size={24} style={{ color:ACCENT }} />
                      </div>
                    </div>
                    <p className="font-medium text-sm" style={{ color:TEXT }}>Connecting…</p>
                    <p className="text-xs mt-1" style={{ color:MUTED }}>Setting up video & audio</p>
                  </div>
                </div>
              ) : !streamClient || !call ? (
                <div className="h-full flex items-center justify-center rounded-2xl" style={{ background:PANEL }}>
                  <div className="text-center p-8">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ background:RED+"22" }}>
                      <PhoneOffIcon size={28} style={{ color:RED }} />
                    </div>
                    <h3 className="font-semibold mb-2" style={{ color:TEXT }}>Video unavailable</h3>
                    <p className="text-xs" style={{ color:MUTED }}>
                      {streamError?.includes("placeholder") || streamError?.includes("missing")
                        ? "Set VITE_STREAM_API_KEY in frontend/.env"
                        : "Check Stream API keys in .env files"}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="h-full">
                  <StreamVideo client={streamClient}>
                    <StreamCall call={call}>
                      <VideoCallUI
                        chatClient={chatClient}
                        channel={channel}
                        isHost={isHost}
                        sessionName={session?.problem}
                        session={session}
                        onExportToPlayground={handleExportToPlayground}
                        onRemoveParticipant={(participantUserId, participantName) =>
                          handleRemoveParticipant(participantUserId, participantName)
                        }
                        onRemoveAllParticipants={handleRemoveAllParticipants}
                        onEndMeeting={handleEndSession}
                        hostActionBusy={removeParticipantMutation.isPending || bulkRemovingParticipants || endSessionMutation.isPending}
                      />
                    </StreamCall>
                  </StreamVideo>
                </div>
              )}
            </div>
          </Panel>
        </PanelGroup>
      </div>

      {/* Settings modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background:"rgba(0,0,0,0.7)" }}
          onClick={e => e.target===e.currentTarget && setShowSettings(false)}>
          <div className="rounded-xl p-5 w-[360px] shadow-2xl" style={{ background:PANEL, border:`1px solid ${BORDER}`, color:TEXT }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold">⚙ Session Settings</h3>
              <button onClick={() => setShowSettings(false)} className="p-1 rounded hover:bg-white/10"><XIcon size={14} style={{ color:MUTED }}/></button>
            </div>
            <div className="rounded-lg p-3 mb-4" style={{ background:BG, border:`1px solid ${BORDER}` }}>
              <div className="text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color:MUTED }}>Keyboard Shortcuts</div>
              {[
                ["Ctrl+Enter","Run code"],["Ctrl+S","Save snippet"],
                ["Ctrl+N","New file"],["Ctrl+Shift+F","Format"],
                ["Ctrl+Z","Undo"],["Ctrl+/","Toggle comment"],
              ].map(([k,v]) => (
                <div key={k} className="flex items-center justify-between text-xs py-0.5">
                  <span style={{ color:MUTED }}>{v}</span>
                  <kbd style={{ background:RAIL, color:ACCENT, padding:"1px 6px", borderRadius:3, border:`1px solid ${BORDER}`, fontSize:11 }}>{k}</kbd>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={handleSaveLocally} className="flex items-center gap-1 px-3 py-1.5 rounded text-xs" style={{ background:ACCENT, color:"#fff" }}><SaveIcon size={11}/>Save</button>
              <button onClick={handleFormat} className="flex items-center gap-1 px-3 py-1.5 rounded text-xs" style={{ background:RAIL, color:TEXT, border:`1px solid ${BORDER}` }}><AlignLeftIcon size={11}/>Format</button>
              <button onClick={handleDownload} className="flex items-center gap-1 px-3 py-1.5 rounded text-xs" style={{ background:RAIL, color:TEXT, border:`1px solid ${BORDER}` }}><DownloadIcon size={11}/>Download</button>
            </div>
          </div>
        </div>
      )}

      <input ref={fileInputRef} type="file" className="hidden" accept=".*" onChange={handleUpload} />
    </div>
  );
}

export default SessionPage;
