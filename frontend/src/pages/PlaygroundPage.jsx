import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import Navbar from "../components/Navbar";
import Editor from "@monaco-editor/react";
import {
  LANGUAGE_DISPLAY, LANGUAGE_VERSIONS, STARTER_CODE, executeCode,
} from "../lib/onecompiler";
import axiosInstance from "../lib/axios";
import { useFileSystem } from "../hooks/useFileSystem";
import { FileExplorer, FileTabs, FileTypeBadge } from "../components/FileExplorer";
import LivePreviewPane from "../components/LivePreviewPane";
import { isPreviewSupported } from "../lib/livePreview";
import {
  PlayIcon, Loader2Icon, DownloadIcon, UploadIcon, Trash2Icon,
  CopyIcon, CheckIcon, TerminalIcon, VideoIcon,
  RotateCcwIcon, SaveIcon, FolderOpenIcon, ChevronRightIcon,
  SettingsIcon, XIcon, PlusIcon, FileIcon,
  SearchIcon, ZapIcon,
  RefreshCwIcon, KeyboardIcon, AlertCircleIcon,
  ClockIcon, Columns2Icon,
  AlignLeftIcon,
  PaletteIcon, EyeIcon,
  TrendingUpIcon, ChevronDownIcon,
} from "lucide-react";
import toast from "react-hot-toast";

// ─── Design themes ─────────────────────────────────────────────────────────────
const THEMES = [
  { id: "vs-dark",  label: "Dark",         bg: "#1e1e1e" },
  { id: "light",    label: "Light",        bg: "#ffffff" },
  { id: "hc-black", label: "High Contrast",bg: "#000000" },
];

const CODE_TRANSFER_KEY = "codesuu_playground_export";
const PLAYGROUND_WORKSPACE_KEY = "codesuu_playground_workspace";

const SIDEBAR_MIN_WIDTH = 200;
const SIDEBAR_MAX_WIDTH = 460;
const PREVIEW_MIN_WIDTH = 300;
const TERMINAL_MIN_HEIGHT = 140;

// ─── Terminal output ──────────────────────────────────────────────────────────
function TerminalOutput({ output, isRunning, executionTime, filename }) {
  const C = {
    dim:"#636e7b", prompt:"#79c0ff", success:"#3fb950",
    error:"#f85149", warn:"#d29922", info:"#58a6ff",
  };
  return (
    <div style={{ fontFamily:"'JetBrains Mono','Fira Code',Consolas,monospace", fontSize:13 }}>
      <div className="flex items-center gap-2 mb-3" style={{ color:C.dim }}>
        <span style={{ color:C.success }}>❯</span>
        <span style={{ color:C.info }}>codesuu</span>
        <span style={{ color:C.dim }}>~/playground $</span>
        <span style={{ color:"#e6edf3" }}>
          {isRunning ? "executing…" : output ? `run ${filename||""}` : "ready"}
        </span>
        {executionTime != null && output && !isRunning && (
          <span className="ml-auto" style={{ color:C.dim }}>{executionTime}ms</span>
        )}
      </div>
      {isRunning && (
        <div className="flex items-center gap-2.5" style={{ color:C.warn }}>
          <Loader2Icon size={13} className="animate-spin" />
          Compiling and executing…
        </div>
      )}
      {!output && !isRunning && (
        <div style={{ color:C.dim }}>
          Press <kbd style={{ background:"#1c2128", color:C.info, padding:"2px 6px", borderRadius:4, border:"1px solid #30363d", fontSize:11 }}>Ctrl+Enter</kbd> to run
        </div>
      )}
      {output?.success === true && (
        <div>
          <div className="flex items-center gap-2 mb-2 text-xs" style={{ color:C.success }}>
            <CheckIcon size={12}/> Execution successful
          </div>
          <pre className="whitespace-pre-wrap leading-relaxed" style={{ color:"#e6edf3" }}>{output.output}</pre>
          {output.stderr && <pre className="whitespace-pre-wrap mt-2" style={{ color:C.warn }}>{output.stderr}</pre>}
          <div className="flex items-center gap-2 mt-3 pt-2 text-xs" style={{ borderTop:"1px solid #21262d", color:C.dim }}>
            <ZapIcon size={10}/>Process exited with code <span style={{ color:C.success }}>0</span>
            {executionTime && <span className="ml-auto">{executionTime}ms</span>}
          </div>
        </div>
      )}
      {output?.success === false && (
        <div>
          {output.output && <pre className="whitespace-pre-wrap mb-2" style={{ color:"#e6edf3" }}>{output.output}</pre>}
          <div className="flex items-center gap-2 mb-1 text-xs" style={{ color:C.error }}>
            <AlertCircleIcon size={12}/> Execution failed
          </div>
          <pre className="whitespace-pre-wrap leading-relaxed" style={{ color:C.error }}>{output.error}</pre>
          <div className="flex items-center gap-2 mt-3 pt-2 text-xs" style={{ borderTop:"1px solid #21262d", color:C.dim }}>
            <AlertCircleIcon size={10}/>Process exited with code <span style={{ color:C.error }}>1</span>
            {executionTime && <span className="ml-auto">{executionTime}ms</span>}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
function PlaygroundPage() {
  const navigate = useNavigate();

  // ── File system ────────────────────────────────────────────────────────────
  const fs = useFileSystem("javascript", { persistKey: PLAYGROUND_WORKSPACE_KEY });

  // ── Editor state ───────────────────────────────────────────────────────────
  const [output, setOutput]           = useState(null);
  const [isRunning, setIsRunning]     = useState(false);
  const [compilerReady, setCompilerReady] = useState(null);
  const [copied, setCopied]           = useState(false);
  const [fontSize, setFontSize]       = useState(14);
  const [theme, setTheme]             = useState("vs-dark");
  const [stdin, setStdin]             = useState("");
  const [executionTime, setExecTime]  = useState(null);
  const [terminalOpen, setTerminalOpen] = useState(true);
  const [sidebarOpen, setSidebarOpen]   = useState(true);
  const [wordWrap, setWordWrap]         = useState(true);
  const [minimap, setMinimap]           = useState(false);
  const [lineNumbers, setLineNumbers]   = useState(true);
  const [isDirty, setIsDirty]           = useState(false);
  const [cursor, setCursor]             = useState({ line:1, col:1 });
  const [showSettings, setShowSettings] = useState(false);
  const [showThemes, setShowThemes]     = useState(false);
  const [splitView, setSplitView]       = useState(false);
  const [splitCode, setSplitCode]       = useState("");
  const [splitLang, setSplitLang]       = useState("python");
  const [splitOutput, setSplitOutput]   = useState(null);
  const [isSplitRunning, setIsSplitRunning] = useState(false);
  const [langSearch, setLangSearch]     = useState("");
  const [langDropdown, setLangDropdown] = useState(false);
  const [terminalTab, setTerminalTab]   = useState("output");
  const [sidebarPanel, setSidebarPanel] = useState("explorer");
  const [previewOpen, setPreviewOpen]   = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(240);
  const [previewWidth, setPreviewWidth] = useState(420);
  const [terminalHeight, setTerminalHeight] = useState(240);

  // Run history / saves / stats
  const [runHistory, setRunHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem("codesuu_runhistory") || "[]"); } catch { return []; }
  });
  const [saves, setSaves] = useState(() => {
    try { return JSON.parse(localStorage.getItem("codesuu_saves") || "[]"); } catch { return []; }
  });
  const [stats, setStats] = useState(() => {
    try { return JSON.parse(localStorage.getItem("codesuu_stats") || '{"runs":0,"passed":0,"failed":0}'); }
    catch { return { runs:0, passed:0, failed:0 }; }
  });

  const fileInputRef = useRef(null);
  const editorRef    = useRef(null);
  const runRef       = useRef(null);
  const dragStateRef = useRef(null);
  const mainPaneRef = useRef(null);
  const editorRowRef = useRef(null);

  const { activeFile, activeFileId } = fs;
  const code     = activeFile?.code     || "";
  const language = activeFile?.language || "javascript";
  const filename = activeFile?.name     || "main.js";
  const ext      = LANGUAGE_VERSIONS[language]?.ext || "txt";
  const lineCount  = code.split("\n").length;
  const charCount  = code.length;
  const livePreviewSupported = isPreviewSupported(activeFile, fs.files);
  const livePreviewVisible = previewOpen && livePreviewSupported;
  const filteredLangs = Object.entries(LANGUAGE_DISPLAY).filter(([, l]) =>
    l.name.toLowerCase().includes(langSearch.toLowerCase())
  );

  // ── Run ─────────────────────────────────────────────────────────────────────
  const handleRunCode = useCallback(async () => {
    if (isRunning) return;
    setIsRunning(true); setOutput(null); setTerminalOpen(true); setTerminalTab("output");
    const t0 = Date.now();
    try {
      const result  = await executeCode(language, code, stdin);
      const elapsed = Date.now() - t0;
      setExecTime(elapsed); setOutput(result);
      const entry = { id:Date.now(), language, code:code.slice(0,300), success:result.success,
        output:(result.success ? result.output : result.error)?.slice(0,200), time:elapsed, timestamp:Date.now() };
      const newHist = [entry, ...runHistory].slice(0, 50);
      setRunHistory(newHist); localStorage.setItem("codesuu_runhistory", JSON.stringify(newHist));
      const ns = { runs:stats.runs+1, passed:stats.passed+(result.success?1:0), failed:stats.failed+(result.success?0:1) };
      setStats(ns); localStorage.setItem("codesuu_stats", JSON.stringify(ns));
    } finally { setIsRunning(false); }
  }, [language, code, stdin, runHistory, stats, isRunning]);

  useEffect(() => { runRef.current = handleRunCode; }, [handleRunCode]);

  const handleSplitRun = async () => {
    setIsSplitRunning(true); setSplitOutput(null); setTerminalTab("split");
    try { const r = await executeCode(splitLang, splitCode, stdin); setSplitOutput(r); }
    finally { setIsSplitRunning(false); }
  };

  // ── File operations ──────────────────────────────────────────────────────
  const handleLanguageChange = (lang) => {
    fs.updateLanguage(activeFileId, lang);
    fs.updateCode(activeFileId, STARTER_CODE[lang] || "");
    if (lang === "html" || lang === "css") setPreviewOpen(true);
    setOutput(null); setLangSearch(""); setLangDropdown(false); setIsDirty(false);
  };

  const handleCodeChange = (val) => {
    fs.updateCode(activeFileId, val || "");
    setIsDirty(true);
  };

  const handleNewFile = (lang = null, name = null) => {
    fs.createFile(lang, name);
    setOutput(null); setIsDirty(false);
  };

  const handleCloseTab = (id) => {
    if (fs.files.length === 1) return;
    fs.deleteFile(id);
    setOutput(null);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true); toast.success("Copied!"); setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type:"text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href=url; a.download=filename; a.click();
    URL.revokeObjectURL(url); toast.success(`Downloaded ${filename}`);
  };

  const handleUpload = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target.result;
      const fileExt = file.name.split(".").pop();
      const langEntry = Object.entries(LANGUAGE_VERSIONS).find(([, v]) => v.ext === fileExt);
      const lang = langEntry?.[0] || language;
      // Create a new file tab with the uploaded content
      const id = fs.createFile(lang, file.name);
      setTimeout(() => fs.updateCode(id, content), 0);
      if (lang === "html" || lang === "css") setPreviewOpen(true);
      setIsDirty(false); toast.success(`Loaded ${file.name}`);
    };
    reader.readAsText(file); e.target.value = "";
  };

  const handleReset = () => {
    if (!window.confirm("Reset to starter code?")) return;
    fs.updateCode(activeFileId, STARTER_CODE[language] || "");
    setOutput(null); setIsDirty(false); toast.success("Reset");
  };

  const handleFormat = useCallback(() => {
    editorRef.current?.getAction("editor.action.formatDocument")?.run();
    toast.success("Formatted");
  }, []);

  const handleSave = useCallback(() => {
    const save = { id:Date.now(), code, language, name:filename, timestamp:Date.now() };
    const ns = [save, ...saves].slice(0, 30);
    setSaves(ns); localStorage.setItem("codesuu_saves", JSON.stringify(ns));
    setIsDirty(false); toast.success("Snippet saved");
  }, [language, code, saves, filename]);

  const handleDeleteSave = (id, e) => {
    e.stopPropagation();
    const updated = saves.filter(s => s.id !== id);
    setSaves(updated); localStorage.setItem("codesuu_saves", JSON.stringify(updated));
    toast.success("Deleted");
  };

  const handleExportToMeeting = () => {
    localStorage.setItem(CODE_TRANSFER_KEY, JSON.stringify({
      source: "playground",
      target: "session",
      timestamp: Date.now(),
      current: { code, language, name: filename },
      workspace: { files: fs.files, activeFileId },
    }));
    toast.success("Code exported → opening Meetings…");
    setTimeout(() => navigate("/meetings"), 1200);
  };

  useEffect(() => {
    const raw = localStorage.getItem(CODE_TRANSFER_KEY);
    if (!raw) return;

    try {
      const payload = JSON.parse(raw);
      if (payload?.target !== "playground") return;

      const incomingFiles = payload?.workspace?.files;
      const incomingActiveId = payload?.workspace?.activeFileId;
      const incomingCode = payload?.current?.code;
      const incomingLanguage = payload?.current?.language;

      if (Array.isArray(incomingFiles) && incomingFiles.length > 0) {
        fs.loadSnapshot({ files: incomingFiles, activeFileId: incomingActiveId });
      } else {
        if (typeof incomingCode === "string") fs.updateCode(activeFileId, incomingCode);
        if (incomingLanguage && LANGUAGE_VERSIONS[incomingLanguage]) {
          fs.updateLanguage(activeFileId, incomingLanguage);
        }
      }

      localStorage.removeItem(CODE_TRANSFER_KEY);
      setOutput(null);
      setIsDirty(false);
      toast.success("✨ Code imported from Meeting!");
    } catch (error) {
      console.debug("[PlaygroundPage] Meeting import skipped:", error?.message || error);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor;
    editor.onDidChangeCursorPosition(e => setCursor({ line:e.position.lineNumber, col:e.position.column }));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current?.());
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => handleSave());
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyN, () => handleNewFile());
  };

  useEffect(() => {
    axiosInstance.get("/execute/status")
      .then(r => setCompilerReady(r.data.configured))
      .catch(() => setCompilerReady(false));
  }, []);

  // Use refs so the keyboard handler never goes stale without re-registering
  const saveRef   = useRef(null);
  const formatRef = useRef(null);
  useEffect(() => { saveRef.current   = handleSave;   }, [handleSave]);
  useEffect(() => { formatRef.current = handleFormat; }, [handleFormat]);

  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey||e.metaKey) && e.key==="Enter") { e.preventDefault(); runRef.current?.(); }
      if ((e.ctrlKey||e.metaKey) && e.key==="s")     { e.preventDefault(); saveRef.current?.(); }
      if ((e.ctrlKey||e.metaKey) && e.shiftKey && e.key==="F") { e.preventDefault(); formatRef.current?.(); }
      if ((e.ctrlKey||e.metaKey) && e.key==="n") { e.preventDefault(); handleNewFile(); }
      if (e.key==="Escape") { setShowSettings(false); setShowThemes(false); setLangDropdown(false); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // register once — all callbacks accessed via stable refs

  const successRate = stats.runs > 0 ? Math.round((stats.passed/stats.runs)*100) : 0;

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
        const maxSidebar = Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH + 20, window.innerWidth - 560));
        const next = clamp(drag.startValue + deltaX, SIDEBAR_MIN_WIDTH, maxSidebar);
        setSidebarWidth(next);
        return;
      }

      if (drag.type === "preview") {
        const deltaX = event.clientX - drag.startX;
        const rowWidth = editorRowRef.current?.clientWidth || window.innerWidth;
        const maxPreview = Math.max(PREVIEW_MIN_WIDTH + 20, Math.floor(rowWidth * 0.6));
        const next = clamp(drag.startValue - deltaX, PREVIEW_MIN_WIDTH, maxPreview);
        setPreviewWidth(next);
        return;
      }

      if (drag.type === "terminal") {
        const deltaY = event.clientY - drag.startY;
        const paneHeight = mainPaneRef.current?.clientHeight || window.innerHeight;
        const maxTerminal = Math.max(220, Math.floor(paneHeight * 0.7));
        const next = clamp(drag.startValue - deltaY, TERMINAL_MIN_HEIGHT, maxTerminal);
        setTerminalHeight(next);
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

  // ── Design tokens ──────────────────────────────────────────────────────────
  const BG     = theme==="light" ? "#f5f5f5" : "#0d1117";
  const PANEL  = theme==="light" ? "#ffffff"  : "#161b22";
  const RAIL   = theme==="light" ? "#e8e8e8"  : "#21262d";
  const BORDER = theme==="light" ? "#d0d7de"  : "#30363d";
  const TEXT   = theme==="light" ? "#24292f"  : "#e6edf3";
  const MUTED  = theme==="light" ? "#57606a"  : "#8b949e";
  const ACCENT = "#388bfd";
  const GREEN  = "#3fb950";
  const RED    = "#f85149";
  const T = { bg:BG, panel:PANEL, rail:RAIL, border:BORDER, text:TEXT, muted:MUTED, accent:ACCENT };

  return (
    <div className="h-screen flex flex-col overflow-hidden pt-14"
      style={{ background:BG, color:TEXT, fontFamily:"'JetBrains Mono','Fira Code',Consolas,monospace" }}>
      <Navbar />

      {/* ── Title bar ── */}
      <div className="flex items-center px-2 select-none shrink-0"
        style={{ background:PANEL, borderBottom:`1px solid ${BORDER}`, height:36 }}>
        {["File","Edit","View","Run","Terminal"].map(m => (
          <button key={m} className="px-3 py-1 text-xs rounded transition hover:bg-white/10" style={{ color:MUTED }}>{m}</button>
        ))}
        <div className="flex-1 text-center">
          <span className="text-xs" style={{ color:MUTED }}>
            {filename}{isDirty ? <span style={{ color:"#d29922" }}> ●</span> : ""}
            {" — "}codesuu Playground
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          <button onClick={() => setPreviewOpen(v => !v)} title="Toggle Live Preview"
            className="p-1.5 rounded hover:bg-white/10 transition"
            style={{ color:livePreviewVisible ? ACCENT : MUTED, opacity:livePreviewSupported ? 1 : 0.55 }}><EyeIcon size={14} /></button>
          <button onClick={() => setSplitView(s => !s)} title="Split Editor"
            className="p-1.5 rounded hover:bg-white/10 transition"
            style={{ color:splitView ? ACCENT : MUTED }}><Columns2Icon size={14} /></button>
          <button onClick={() => setShowThemes(s => !s)} title="Theme"
            className="p-1.5 rounded hover:bg-white/10 transition" style={{ color:MUTED }}><PaletteIcon size={14} /></button>
          <button onClick={() => setShowSettings(s => !s)} title="Settings"
            className="p-1.5 rounded hover:bg-white/10 transition" style={{ color:MUTED }}><SettingsIcon size={14} /></button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* ── Activity bar ── */}
        <div className="flex flex-col items-center py-2 gap-1 shrink-0"
          style={{ width:44, background:PANEL, borderRight:`1px solid ${BORDER}` }}>
          {[
            { icon:FileIcon,       id:"explorer", title:"Explorer (Ctrl+B)" },
            { icon:ClockIcon,      id:"history",  title:"Run History" },
            { icon:TrendingUpIcon, id:"stats",    title:"Stats" },
          ].map(({ icon:Icon, id, title }) => {
            const active = sidebarOpen && sidebarPanel===id;
            return (
              <button key={id} title={title}
                onClick={() => { if (sidebarPanel===id && sidebarOpen) setSidebarOpen(false); else { setSidebarPanel(id); setSidebarOpen(true); } }}
                className="p-2 rounded relative transition"
                style={{ borderLeft:active?`2px solid ${TEXT}`:"2px solid transparent", color:active?TEXT:MUTED }}>
                <Icon size={20} />
              </button>
            );
          })}
          <div className="flex-1" />
          <button title="Settings" onClick={() => setShowSettings(s => !s)}
            className="p-2 rounded hover:bg-white/10 transition" style={{ color:MUTED }}>
            <SettingsIcon size={20} />
          </button>
        </div>

        {/* ── Sidebar ── */}
        {sidebarOpen && (
          <div className="flex flex-col overflow-hidden shrink-0"
            style={{ width:sidebarWidth, background:PANEL, borderRight:`1px solid ${BORDER}` }}>

            {sidebarPanel==="explorer" && (
              <>
                <div className="px-4 py-2 flex items-center justify-between shrink-0"
                  style={{ borderBottom:`1px solid ${BORDER}` }}>
                  <span className="text-xs font-semibold tracking-widest uppercase" style={{ color:MUTED }}>Explorer</span>
                  <button onClick={() => handleNewFile()} title="New File"
                    className="p-0.5 rounded hover:bg-white/10 transition" style={{ color:MUTED }}>
                    <PlusIcon size={14} />
                  </button>
                </div>

                {/* Language picker */}
                <div className="px-3 py-2 shrink-0" style={{ borderBottom:`1px solid ${BORDER}` }}>
                  <div className="text-xs mb-1.5" style={{ color:MUTED }}>Language</div>
                  <div className="relative">
                    <button onClick={() => setLangDropdown(v => !v)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs transition"
                      style={{ background:RAIL, border:`1px solid ${BORDER}`, color:TEXT }}>
                      <FileTypeBadge lang={language} />
                      <span className="flex-1 text-left">{LANGUAGE_DISPLAY[language]?.name}</span>
                      <ChevronDownIcon size={12} style={{ color:MUTED }} />
                    </button>
                    {langDropdown && (
                      <div className="absolute left-0 right-0 top-full mt-1 rounded-lg overflow-hidden shadow-2xl z-50"
                        style={{ background:PANEL, border:`1px solid ${BORDER}`, maxHeight:240, overflowY:"auto" }}>
                        <div className="px-2 py-1.5 sticky top-0" style={{ background:PANEL, borderBottom:`1px solid ${BORDER}` }}>
                          <div className="flex items-center gap-1.5 px-2 py-1 rounded"
                            style={{ background:RAIL, border:`1px solid ${BORDER}` }}>
                            <SearchIcon size={11} style={{ color:MUTED }} />
                            <input autoFocus value={langSearch} onChange={e => setLangSearch(e.target.value)}
                              placeholder="Search…" className="flex-1 bg-transparent outline-none text-xs" style={{ color:TEXT }} />
                          </div>
                        </div>
                        {filteredLangs.map(([key, lang]) => (
                          <button key={key} onClick={() => handleLanguageChange(key)}
                            className="w-full flex items-center gap-2 px-3 py-1.5 text-xs transition hover:bg-white/5"
                            style={{ color:language===key ? ACCENT : TEXT, background:language===key ? ACCENT+"18" : "transparent" }}>
                            <span className="text-sm leading-none">{lang.icon}</span>
                            <span>{lang.name}</span>
                            <span className="ml-auto text-xs" style={{ color:MUTED }}>{LANGUAGE_VERSIONS[key]?.version}</span>
                          </button>
                        ))}
                        {filteredLangs.length===0 && <div className="px-3 py-4 text-xs text-center" style={{ color:MUTED }}>No results</div>}
                      </div>
                    )}
                  </div>
                </div>

                {/* VS Code file explorer */}
                <div className="flex-1 overflow-y-auto">
                  <div className="py-1">
                    <div className="px-3 py-1 text-xs font-semibold uppercase tracking-widest flex items-center" style={{ color:MUTED }}>
                      <FolderOpenIcon size={12} className="mr-1.5" /> PLAYGROUND
                    </div>
                    <FileExplorer
                      files={fs.files}
                      activeFileId={activeFileId}
                      onSelect={id => { fs.switchFile(id); setOutput(null); setIsDirty(false); }}
                      onNew={handleNewFile}
                      onRename={fs.renameFile}
                      onDelete={id => { fs.deleteFile(id); setOutput(null); }}
                      onDuplicate={fs.duplicateFile}
                      theme={T}
                      canEdit={true}
                      label="Open Files"
                    />
                  </div>

                  {/* Saved snippets */}
                  <div className="px-2 py-2 mt-2" style={{ borderTop:`1px solid ${BORDER}` }}>
                    <div className="text-xs uppercase font-semibold px-2 mb-1 flex items-center justify-between" style={{ color:MUTED }}>
                      <span>Saved ({saves.length}/30)</span>
                    </div>
                    {saves.length===0 && <div className="px-2 text-xs" style={{ color:MUTED }}>Ctrl+S to save snippets</div>}
                    {saves.map(s => (
                      <div key={s.id} onClick={() => { fs.updateCode(activeFileId, s.code); fs.updateLanguage(activeFileId, s.language); toast.success("Snippet loaded"); }}
                        className="flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer group transition hover:bg-white/5">
                        <FileTypeBadge lang={s.language} />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs truncate" style={{ color:TEXT }}>{s.name}</div>
                          <div className="text-xs" style={{ color:MUTED }}>{new Date(s.timestamp).toLocaleTimeString()}</div>
                        </div>
                        <button onClick={e => handleDeleteSave(s.id, e)} className="opacity-0 group-hover:opacity-100 transition p-0.5 rounded hover:bg-white/10">
                          <XIcon size={10} style={{ color:RED }} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {sidebarPanel==="history" && (
              <>
                <div className="px-4 py-2 flex items-center justify-between shrink-0" style={{ borderBottom:`1px solid ${BORDER}` }}>
                  <span className="text-xs font-semibold tracking-widest uppercase" style={{ color:MUTED }}>History ({runHistory.length})</span>
                  <button onClick={() => { setRunHistory([]); localStorage.removeItem("codesuu_runhistory"); }}
                    title="Clear" className="p-0.5 rounded hover:bg-white/10 transition" style={{ color:MUTED }}>
                    <Trash2Icon size={14} />
                  </button>
                </div>
                {runHistory.length===0 && <div className="px-4 py-6 text-xs" style={{ color:MUTED }}>No runs yet.</div>}
                <div className="flex-1 overflow-y-auto">
                  {runHistory.map(h => (
                    <div key={h.id} onClick={() => { fs.updateCode(activeFileId, h.code); fs.updateLanguage(activeFileId, h.language); toast.success("Loaded from history"); }}
                      className="px-3 py-2 border-b cursor-pointer hover:bg-white/5 transition" style={{ borderColor:BORDER }}>
                      <div className="flex items-center gap-2 mb-1">
                        <FileTypeBadge lang={h.language} />
                        <span className="text-xs" style={{ color:h.success ? GREEN : RED }}>{h.success?"✓":"✗"} {h.time}ms</span>
                        <span className="text-xs ml-auto" style={{ color:MUTED }}>{new Date(h.timestamp).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</span>
                      </div>
                      <pre className="text-xs truncate" style={{ color:MUTED }}>{h.output}</pre>
                    </div>
                  ))}
                </div>
              </>
            )}

            {sidebarPanel==="stats" && (
              <>
                <div className="px-4 py-2 shrink-0" style={{ borderBottom:`1px solid ${BORDER}` }}>
                  <span className="text-xs font-semibold tracking-widest uppercase" style={{ color:MUTED }}>Stats</span>
                </div>
                <div className="p-4 space-y-4">
                  {[
                    { label:"Total Runs",  value:stats.runs,   color:ACCENT },
                    { label:"Passed",      value:stats.passed, color:GREEN },
                    { label:"Failed",      value:stats.failed, color:RED },
                    { label:"Success Rate",value:`${successRate}%`, color:successRate>=70?GREEN:"#d29922" },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="flex items-center justify-between">
                      <span className="text-xs" style={{ color:MUTED }}>{label}</span>
                      <span className="text-sm font-bold" style={{ color }}>{value}</span>
                    </div>
                  ))}
                  {stats.runs>0 && (
                    <div>
                      <div className="text-xs mb-1" style={{ color:MUTED }}>Pass rate</div>
                      <div className="rounded-full overflow-hidden" style={{ background:RAIL, height:5 }}>
                        <div className="h-full rounded-full transition-all"
                          style={{ width:`${successRate}%`, background:successRate>=70?GREEN:"#d29922" }} />
                      </div>
                    </div>
                  )}
                  <button onClick={() => { setStats({runs:0,passed:0,failed:0}); localStorage.removeItem("codesuu_stats"); toast.success("Stats reset"); }}
                    className="w-full text-xs py-1.5 px-3 rounded transition hover:bg-white/10" style={{ color:MUTED, border:`1px solid ${BORDER}` }}>
                    Reset Stats
                  </button>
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

        {/* ── Main editor area ── */}
        <div ref={mainPaneRef} className="flex flex-col flex-1 overflow-hidden">

          {/* Enhanced tab bar via FileTabs */}
          <FileTabs
            files={fs.files}
            activeFileId={activeFileId}
            onSelect={id => { fs.switchFile(id); setOutput(null); }}
            onNew={() => handleNewFile()}
            onClose={handleCloseTab}
            onRename={fs.renameFile}
            onDuplicate={fs.duplicateFile}
            canEdit={true}
            theme={T}
          >
            {/* Right-side toolbar */}
            <div className="flex items-center gap-0.5 px-2 shrink-0">
              <button onClick={handleFormat} title="Format (Ctrl+Shift+F)" className="p-1.5 rounded transition hover:bg-white/10" style={{ color:MUTED }}><AlignLeftIcon size={13} /></button>
              <button onClick={() => setPreviewOpen(v => !v)} title="Toggle Live Preview" className="p-1.5 rounded transition hover:bg-white/10"
                style={{ color:livePreviewVisible ? ACCENT : MUTED, opacity:livePreviewSupported ? 1 : 0.55 }}><EyeIcon size={13} /></button>
              <button onClick={handleCopy} title="Copy" className="p-1.5 rounded transition hover:bg-white/10" style={{ color:copied?GREEN:MUTED }}>
                {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
              </button>
              <button onClick={handleSave} title="Save (Ctrl+S)" className="p-1.5 rounded transition hover:bg-white/10" style={{ color:isDirty?"#d29922":MUTED }}><SaveIcon size={13} /></button>
              <button onClick={() => fileInputRef.current?.click()} title="Open file" className="p-1.5 rounded transition hover:bg-white/10" style={{ color:MUTED }}><FolderOpenIcon size={13} /></button>
              <button onClick={handleDownload} title="Download" className="p-1.5 rounded transition hover:bg-white/10" style={{ color:MUTED }}><DownloadIcon size={13} /></button>
              <button onClick={handleReset} title="Reset code" className="p-1.5 rounded transition hover:bg-white/10" style={{ color:MUTED }}><RotateCcwIcon size={13} /></button>
              <div style={{ width:1, height:18, background:BORDER, margin:"0 4px" }} />
              <button onClick={handleExportToMeeting} title="Export to Meeting"
                className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition"
                style={{ background:"#7c3aed22", border:"1px solid #7c3aed55", color:"#a78bfa" }}>
                <VideoIcon size={11}/>Meeting
              </button>
              <button onClick={handleRunCode} disabled={isRunning}
                className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold ml-1 transition"
                style={{
                  background:isRunning?`${GREEN}33`:GREEN,
                  color:isRunning?GREEN:"#000",
                  border:`1px solid ${isRunning?GREEN+"44":"transparent"}`,
                  opacity:isRunning?0.8:1, minWidth:72,
                }}>
                {isRunning ? <><Loader2Icon size={12} className="animate-spin"/>Running</> : <><PlayIcon size={12}/>Run</>}
              </button>
            </div>
          </FileTabs>

          {/* Compiler banner */}
          {compilerReady===false && (
            <div className="flex items-center gap-3 px-4 py-2 shrink-0 text-xs"
              style={{ background:"#3b1f00", borderBottom:"1px solid #d2990044", color:"#f0a830" }}>
              <span style={{ fontSize:16 }}>⚠️</span>
              <span className="font-semibold">Compiler not configured.</span>
              <span style={{ color:"#c8841a" }}>
                Set <code style={{ background:"#2a1500", padding:"1px 5px", borderRadius:3 }}>ONECOMPILER_API_KEY</code> in{" "}
                <code style={{ background:"#2a1500", padding:"1px 5px", borderRadius:3 }}>backend/.env</code> then restart.
              </span>
              <a href="https://rapidapi.com/onecompiler-onecompiler-default/api/onecompiler-apis"
                target="_blank" rel="noopener noreferrer" className="ml-auto underline shrink-0" style={{ color:"#f0a830" }}>
                Get free API key →
              </a>
            </div>
          )}

          {/* Breadcrumb */}
          <div className="flex items-center gap-1 px-3 text-xs shrink-0"
            style={{ background:BG, borderBottom:`1px solid ${BORDER}`, height:22, color:MUTED }}>
            <span>playground</span>
            <ChevronRightIcon size={10} />
            <span style={{ color:TEXT }}>{filename}</span>
            <ChevronRightIcon size={10} />
            <span>Ln {cursor.line}</span>
            <div className="flex-1" />
            <span>{charCount} chars · {lineCount} lines · {LANGUAGE_DISPLAY[language]?.name}</span>
          </div>

          {/* Editors */}
          <div ref={editorRowRef} className="flex flex-1 overflow-hidden" style={{ background:BG }}>
            <div className="flex flex-1 min-w-0 overflow-hidden">
              {/* Primary editor */}
              <div className={`flex flex-col ${splitView?"flex-1 border-r":"flex-1"}`} style={{ borderColor:BORDER }}>
                <Editor
                  key={activeFileId}
                  height="100%"
                  language={LANGUAGE_DISPLAY[language]?.monacoLang || "plaintext"}
                  value={code}
                  onChange={handleCodeChange}
                  theme={theme}
                  onMount={handleEditorMount}
                  options={{
                    fontSize, fontFamily:"'JetBrains Mono','Fira Code',Consolas,monospace",
                    lineNumbers:lineNumbers?"on":"off", scrollBeyondLastLine:false,
                    automaticLayout:true, minimap:{ enabled:minimap },
                    wordWrap:wordWrap?"on":"off", folding:true,
                    suggest:{ showKeywords:true },
                    quickSuggestions:{ other:true, comments:false, strings:false },
                    tabSize:2, formatOnPaste:true, formatOnType:true,
                    renderLineHighlight:"gutter", cursorBlinking:"smooth",
                    cursorSmoothCaretAnimation:"on", smoothScrolling:true,
                    fontLigatures:true, bracketPairColorization:{ enabled:true },
                    guides:{ bracketPairs:true }, padding:{ top:12, bottom:12 },
                    lineHeight:1.6, letterSpacing:0.3,
                  }}
                />
              </div>

              {/* Split editor */}
              {splitView && (
                <div className="flex flex-col flex-1">
                  <div className="flex items-center gap-2 px-3 shrink-0"
                    style={{ background:PANEL, borderBottom:`1px solid ${BORDER}`, height:36 }}>
                    <select value={splitLang}
                      onChange={e => { setSplitLang(e.target.value); setSplitCode(STARTER_CODE[e.target.value]||""); }}
                      className="text-xs rounded px-2 py-0.5 outline-none"
                      style={{ background:RAIL, color:TEXT, border:`1px solid ${BORDER}` }}>
                      {Object.entries(LANGUAGE_DISPLAY).map(([k,l]) => (
                        <option key={k} value={k}>{l.icon} {l.name}</option>
                      ))}
                    </select>
                    <div className="flex-1" />
                    <button onClick={handleSplitRun} disabled={isSplitRunning}
                      className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition"
                      style={{ background:isSplitRunning?`${GREEN}33`:GREEN, color:isSplitRunning?GREEN:"#000" }}>
                      {isSplitRunning ? <Loader2Icon size={11} className="animate-spin"/> : <PlayIcon size={11}/>} Run
                    </button>
                  </div>
                  <Editor
                    height="100%"
                    language={LANGUAGE_DISPLAY[splitLang]?.monacoLang || "plaintext"}
                    value={splitCode || STARTER_CODE[splitLang] || ""}
                    onChange={v => setSplitCode(v||"")}
                    theme={theme}
                    options={{ fontSize, fontFamily:"'JetBrains Mono','Fira Code',Consolas,monospace",
                      lineNumbers:"on", scrollBeyondLastLine:false, automaticLayout:true,
                      minimap:{ enabled:false }, tabSize:2, padding:{ top:12 }, lineHeight:1.6 }}
                  />
                </div>
              )}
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
              <div style={{ height:terminalHeight, background:"#0d1117", borderTop:`1px solid ${BORDER}` }}
                className="flex flex-col shrink-0">
                <div className="flex items-center shrink-0"
                  style={{ background:"#161b22", borderBottom:`1px solid ${BORDER}`, height:32 }}>
                  {[
                    { id:"output", icon:TerminalIcon, label:"Output",   ok:output?.success },
                    { id:"stdin",  icon:KeyboardIcon, label:"Stdin" },
                    ...(splitView ? [{ id:"split", icon:Columns2Icon, label:"Split", ok:splitOutput?.success }] : []),
                  ].map(({ id, icon:Icon, label, ok }) => (
                    <button key={id} onClick={() => setTerminalTab(id)}
                      className="flex items-center gap-1.5 px-4 h-full text-xs border-r transition"
                      style={{ borderColor:BORDER, color:terminalTab===id?TEXT:MUTED,
                        background:terminalTab===id?"#0d1117":"transparent",
                        borderTop:terminalTab===id?`1px solid ${ACCENT}`:"1px solid transparent" }}>
                      <Icon size={11}/>{label}
                      {ok===true  && <span style={{ color:GREEN, marginLeft:4 }}>✓</span>}
                      {ok===false && <span style={{ color:RED,   marginLeft:4 }}>✗</span>}
                      {id==="output" && output && executionTime!=null && (
                        <span className="ml-1" style={{ color:MUTED }}>{executionTime}ms</span>
                      )}
                    </button>
                  ))}
                  <div className="flex-1" />
                  <div className="flex items-center gap-1.5 px-3">
                    {(output||splitOutput) && (
                      <button onClick={() => { setOutput(null); setSplitOutput(null); }} title="Clear">
                        <Trash2Icon size={11} style={{ color:MUTED }} />
                      </button>
                    )}
                    <button onClick={isRunning?undefined:handleRunCode} disabled={isRunning} title="Re-run">
                      {isRunning ? <Loader2Icon size={11} className="animate-spin" style={{ color:GREEN }}/> : <RefreshCwIcon size={11} style={{ color:MUTED }}/>}
                    </button>
                    <button onClick={() => setTerminalOpen(false)}><XIcon size={11} style={{ color:MUTED }} /></button>
                  </div>
                </div>
                <div className="flex flex-1 overflow-hidden">
                  <div className={`flex-1 overflow-auto p-4 ${splitView&&terminalTab!=="split"?"border-r":""}`} style={{ borderColor:BORDER }}>
                    {terminalTab==="stdin" ? (
                      <textarea className="w-full h-full bg-transparent outline-none resize-none text-xs"
                        style={{ color:TEXT, caretColor:ACCENT, fontFamily:"inherit" }}
                        placeholder="Enter stdin input (one value per line)…" value={stdin} onChange={e => setStdin(e.target.value)} />
                    ) : terminalTab==="split" ? (
                      <TerminalOutput output={splitOutput} isRunning={isSplitRunning} executionTime={null}
                        filename={`split.${LANGUAGE_VERSIONS[splitLang]?.ext}`} />
                    ) : (
                      <TerminalOutput output={output} isRunning={isRunning} executionTime={executionTime} filename={filename} />
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Status bar */}
      <div className="flex items-center px-3 text-xs select-none justify-between shrink-0"
        style={{ background:ACCENT, height:22, color:"#ffffff" }}>
        <div className="flex items-center gap-4">
          <span>main</span>
          <span className="opacity-70">{stats.runs>0?`${stats.runs} runs · ${successRate}% pass`:"No runs yet"}</span>
        </div>
        <div className="flex items-center gap-4">
          <span>Ln {cursor.line}, Col {cursor.col}</span>
          <span>{lineCount} lines</span>
          <span>UTF-8</span>
          <button onClick={() => setTerminalOpen(t => !t)} className="hover:bg-white/20 px-2 rounded flex items-center gap-1">
            <TerminalIcon size={11}/>Terminal
          </button>
          <button onClick={() => setSplitView(s => !s)} className="hover:bg-white/20 px-2 rounded flex items-center gap-1">
            <Columns2Icon size={11}/>Split
          </button>
          <button onClick={() => setPreviewOpen(v => !v)} className="hover:bg-white/20 px-2 rounded flex items-center gap-1"
            style={{ opacity:livePreviewSupported ? 1 : 0.7 }}>
            <EyeIcon size={11}/>Preview
          </button>
          <button onClick={() => setFontSize(f => Math.max(10,f-1))} className="hover:bg-white/20 px-1 rounded">A−</button>
          <span>{fontSize}px</span>
          <button onClick={() => setFontSize(f => Math.min(28,f+1))} className="hover:bg-white/20 px-1 rounded">A+</button>
        </div>
      </div>

      {/* Theme picker */}
      {showThemes && (
        <div className="fixed bottom-8 right-4 z-50 rounded-xl overflow-hidden shadow-2xl"
          style={{ background:PANEL, border:`1px solid ${BORDER}`, minWidth:160 }}>
          {THEMES.map(t => (
            <button key={t.id} onClick={() => { setTheme(t.id); setShowThemes(false); toast.success(`Theme: ${t.label}`); }}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition hover:bg-white/10"
              style={{ color:theme===t.id?ACCENT:TEXT }}>
              <span className="size-4 rounded" style={{ background:t.bg, border:`1px solid ${BORDER}` }} />
              {t.label}
              {theme===t.id && <CheckIcon size={12} className="ml-auto" />}
            </button>
          ))}
        </div>
      )}

      {/* Settings modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background:"rgba(0,0,0,0.7)" }}
          onClick={e => e.target===e.currentTarget && setShowSettings(false)}>
          <div className="rounded-xl p-6 w-[400px] max-h-[88vh] overflow-y-auto shadow-2xl"
            style={{ background:PANEL, border:`1px solid ${BORDER}`, color:TEXT }}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-base">⚙ Editor Preferences</h3>
              <button onClick={() => setShowSettings(false)} className="p-1 rounded hover:bg-white/10"><XIcon size={15} style={{ color:MUTED }} /></button>
            </div>
            <div className="space-y-3 mb-5">
              {[
                { label:"Word Wrap",    val:wordWrap,    set:setWordWrap },
                { label:"Minimap",      val:minimap,     set:setMinimap },
                { label:"Line Numbers", val:lineNumbers, set:setLineNumbers },
                { label:"Split View",   val:splitView,   set:setSplitView },
              ].map(({ label, val, set }) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-sm">{label}</span>
                  <button onClick={() => set(v => !v)}
                    className="w-10 h-5 rounded-full relative transition"
                    style={{ background:val?ACCENT:RAIL, border:`1px solid ${BORDER}` }}>
                    <div className="absolute w-3.5 h-3.5 rounded-full bg-white top-[3px] transition-all"
                      style={{ left:val?"calc(100% - 18px)":3 }} />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between mb-5">
              <span className="text-sm">Font Size</span>
              <div className="flex items-center gap-2">
                <button onClick={() => setFontSize(f => Math.max(10,f-1))} className="px-2 py-0.5 rounded" style={{ background:RAIL, border:`1px solid ${BORDER}` }}>−</button>
                <span className="w-8 text-center text-sm">{fontSize}</span>
                <button onClick={() => setFontSize(f => Math.min(28,f+1))} className="px-2 py-0.5 rounded" style={{ background:RAIL, border:`1px solid ${BORDER}` }}>+</button>
              </div>
            </div>
            <div className="rounded-lg p-3 mb-5" style={{ background:BG, border:`1px solid ${BORDER}` }}>
              <div className="text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color:MUTED }}>Shortcuts</div>
              {[
                ["Ctrl+Enter","Run code"],["Ctrl+S","Save snippet"],["Ctrl+N","New file"],
                ["Ctrl+Shift+F","Format code"],["Ctrl+Z","Undo"],["Ctrl+/","Toggle comment"],
              ].map(([k,v]) => (
                <div key={k} className="flex items-center justify-between text-xs py-0.5">
                  <span style={{ color:MUTED }}>{v}</span>
                  <kbd style={{ background:RAIL, color:ACCENT, padding:"1px 6px", borderRadius:4, border:`1px solid ${BORDER}`, fontSize:11 }}>{k}</kbd>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-3" style={{ borderTop:`1px solid ${BORDER}` }}>
              <button onClick={handleSave} className="flex items-center gap-1 px-3 py-1.5 rounded text-xs" style={{ background:ACCENT, color:"#fff" }}><SaveIcon size={12}/>Save</button>
              <button onClick={handleFormat} className="flex items-center gap-1 px-3 py-1.5 rounded text-xs" style={{ background:RAIL, color:TEXT, border:`1px solid ${BORDER}` }}><AlignLeftIcon size={12}/>Format</button>
              <button onClick={handleDownload} className="flex items-center gap-1 px-3 py-1.5 rounded text-xs" style={{ background:RAIL, color:TEXT, border:`1px solid ${BORDER}` }}><DownloadIcon size={12}/>Download</button>
              <button onClick={handleReset} className="flex items-center gap-1 px-3 py-1.5 rounded text-xs" style={{ background:"#3b0d0c", color:RED, border:`1px solid ${RED}33` }}><RotateCcwIcon size={12}/>Reset</button>
            </div>
          </div>
        </div>
      )}

      <input ref={fileInputRef} type="file" className="hidden" accept=".*" onChange={handleUpload} />
    </div>
  );
}

export default PlaygroundPage;
