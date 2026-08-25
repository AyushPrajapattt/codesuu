import { useState, useRef, useEffect, useCallback } from "react";
import {
  PlusIcon, XIcon, PencilIcon, CopyIcon, Trash2Icon,
  ChevronDownIcon, FileIcon,
  MoreHorizontalIcon,
} from "lucide-react";
import { LANGUAGE_DISPLAY, LANGUAGE_VERSIONS } from "../lib/onecompiler";

// ── File icon colors and short labels ─────────────────────────────────────────
const LANG_COLOR = {
  html:"#e34f26", css:"#1572b6",
  javascript:"#f7df1e", typescript:"#3178c6", python:"#3776ab", java:"#ed8b00",
  cpp:"#00599c", c:"#a8b9cc", csharp:"#239120", go:"#00acd7", rust:"#ce4a06",
  ruby:"#cc342d", php:"#777bb4", swift:"#fa7343", kotlin:"#7f52ff", scala:"#dc322f",
  r:"#276dc3", perl:"#39457e", bash:"#4eaa25", lua:"#2c2d72", dart:"#0175c2",
  haskell:"#5d4f85", elixir:"#9b59b6", nim:"#ffe953", zig:"#f7a41d",
  clojure:"#63b132", julia:"#9558b2",
};
const LANG_SHORT = {
  html:"HT", css:"CS",
  javascript:"JS", typescript:"TS", python:"PY", java:"JV",
  cpp:"C++", c:"C·", csharp:"C#", go:"GO", rust:"RS",
  ruby:"RB", php:"PHP", swift:"SW", kotlin:"KT", scala:"SC",
  r:"R·", perl:"PL", bash:"SH", lua:"LU", dart:"DT", haskell:"HS",
  elixir:"EX", nim:"NI", zig:"ZG", clojure:"CJ", julia:"JL",
};

export function FileTypeBadge({ lang, size = "sm" }) {
  const color = LANG_COLOR[lang] || "#8b949e";
  const short = LANG_SHORT[lang]  || "??";
  const pad   = size === "sm" ? "px-1 py-0.5 text-[9px]" : "px-1.5 py-0.5 text-[10px]";
  return (
    <span className={`font-bold rounded-sm leading-none select-none ${pad}`}
      style={{ background: color + "28", color, border: `1px solid ${color}44` }}>
      {short}
    </span>
  );
}

// ── Tiny right-click / kebab context menu ─────────────────────────────────────
function ContextMenu({ x, y, items, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => { if (!ref.current?.contains(e.target)) onClose(); };
    setTimeout(() => document.addEventListener("mousedown", close), 0);
    return () => document.removeEventListener("mousedown", close);
  }, [onClose]);

  return (
    <div ref={ref}
      className="fixed z-[9999] rounded-lg overflow-hidden select-none shadow-2xl"
      style={{ top: y, left: x, background: "#1c2128", border: "1px solid #30363d", minWidth: 160 }}>
      {items.map((item, i) =>
        item === "---" ? (
          <div key={i} style={{ height: 1, background: "#30363d", margin: "2px 0" }} />
        ) : (
          <button key={i}
            onClick={() => { item.onClick(); onClose(); }}
            className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs transition hover:bg-white/10"
            style={{ color: item.danger ? "#f85149" : "#e6edf3" }}>
            {item.icon && <item.icon size={13} style={{ opacity: 0.8 }} />}
            {item.label}
            {item.shortcut && (
              <span className="ml-auto text-[10px]" style={{ color: "#8b949e" }}>{item.shortcut}</span>
            )}
          </button>
        )
      )}
    </div>
  );
}

// ── Inline editable filename ──────────────────────────────────────────────────
function InlineRename({ value, onConfirm, onCancel }) {
  const [draft, setDraft] = useState(value);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const confirm = () => { if (draft.trim()) onConfirm(draft.trim()); else onCancel(); };

  return (
    <input
      ref={inputRef}
      value={draft}
      onChange={e => setDraft(e.target.value)}
      onKeyDown={e => {
        if (e.key === "Enter")  confirm();
        if (e.key === "Escape") onCancel();
        e.stopPropagation();
      }}
      onBlur={confirm}
      onClick={e => e.stopPropagation()}
      className="flex-1 outline-none rounded px-1 text-xs"
      style={{
        background: "#0d1117", color: "#e6edf3",
        border: "1px solid #388bfd", minWidth: 0,
      }}
    />
  );
}

// ── Main FileExplorer component ───────────────────────────────────────────────
/**
 * Props:
 *   files         [{ id, name, language, code }]
 *   activeFileId  string
 *   onSelect(id)
 *   onNew(lang?, name?)
 *   onRename(id, newName)
 *   onDelete(id)
 *   onDuplicate(id)
 *   onLanguageChange(id, lang)  – optional
 *   theme         { bg, panel, rail, border, text, muted, accent }
 *   canEdit       bool  – false = read-only (disable create/rename/delete)
 *   label         string – section title (default "Files")
 */
export function FileExplorer({
  files,
  activeFileId,
  onSelect,
  onNew,
  onRename,
  onDelete,
  onDuplicate,
  onLanguageChange,
  theme,
  canEdit = true,
  label = "Files",
}) {
  const T = theme || { bg:"#0d1117", panel:"#161b22", rail:"#21262d", border:"#30363d", text:"#e6edf3", muted:"#8b949e", accent:"#388bfd" };

  const [renamingId, setRenamingId]     = useState(null);   // file being renamed
  const [newFileMode, setNewFileMode]   = useState(false);  // creating new file
  const [newName, setNewName]           = useState("");
  const [contextMenu, setContextMenu]   = useState(null);   // { x, y, fileId }
  const [langPickerId, setLangPickerId] = useState(null);   // which file's lang picker is open
  const [collapsed, setCollapsed]       = useState(false);
  const newInputRef = useRef(null);

  // Focus new-file input
  useEffect(() => {
    if (newFileMode) { newInputRef.current?.focus(); newInputRef.current?.select(); }
  }, [newFileMode]);

  const startNewFile = () => {
    if (!canEdit) return;
    setNewFileMode(true);
    setNewName("untitled.js");
  };

  const confirmNew = () => {
    const name = newName.trim() || "untitled.js";
    onNew(null, name);
    setNewFileMode(false);
    setNewName("");
  };

  const cancelNew = () => { setNewFileMode(false); setNewName(""); };

  const handleContextMenu = (e, fileId) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, fileId });
  };

  const contextItems = (fileId) => [
    canEdit && {
      label: "Rename",
      icon: PencilIcon,
      shortcut: "F2",
      onClick: () => setRenamingId(fileId),
    },
    {
      label: "Duplicate",
      icon: CopyIcon,
      onClick: () => onDuplicate(fileId),
    },
    "---",
    canEdit && {
      label: "Delete",
      icon: Trash2Icon,
      danger: true,
      onClick: () => onDelete(fileId),
    },
  ].filter(Boolean);

  return (
    <div className="flex flex-col" style={{ color: T.text }}>
      {/* Section header */}
      <div
        className="flex items-center gap-1 px-2 py-1.5 cursor-pointer select-none"
        style={{ borderBottom: `1px solid ${T.border}` }}
        onClick={() => setCollapsed(v => !v)}
      >
        <ChevronDownIcon
          size={12}
          style={{ color: T.muted, transform: collapsed ? "rotate(-90deg)" : "none", transition: "transform 0.15s" }}
        />
        <span className="text-xs font-semibold uppercase tracking-widest flex-1" style={{ color: T.muted }}>
          {label}
        </span>
        <span className="text-xs" style={{ color: T.muted }}>{files.length}</span>
        {canEdit && (
          <button
            onClick={e => { e.stopPropagation(); startNewFile(); }}
            title="New File (Ctrl+N)"
            className="p-0.5 rounded hover:bg-white/10 transition ml-1"
            style={{ color: T.muted }}
          >
            <PlusIcon size={13} />
          </button>
        )}
      </div>

      {!collapsed && (
        <div>
          {/* File list */}
          {files.map((file) => {
            const isActive   = file.id === activeFileId;
            const isRenaming = renamingId === file.id;

            return (
              <div key={file.id}
                onClick={() => onSelect(file.id)}
                onContextMenu={e => handleContextMenu(e, file.id)}
                onDoubleClick={e => {
                  e.stopPropagation();
                  if (canEdit) setRenamingId(file.id);
                }}
                className="flex items-center gap-1.5 px-2 py-1 cursor-pointer group transition relative"
                style={{
                  background: isActive ? T.accent + "1a" : "transparent",
                  borderLeft: `2px solid ${isActive ? T.accent : "transparent"}`,
                }}
              >
                <FileTypeBadge lang={file.language} />

                {isRenaming ? (
                  <InlineRename
                    value={file.name}
                    onConfirm={n => { onRename(file.id, n); setRenamingId(null); }}
                    onCancel={() => setRenamingId(null)}
                  />
                ) : (
                  <span
                    className="flex-1 text-xs truncate"
                    style={{ color: isActive ? T.text : T.muted }}
                    title={file.name}
                  >
                    {file.name}
                  </span>
                )}

                {/* Hover actions */}
                {!isRenaming && (
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition">
                    {canEdit && (
                      <button
                        onClick={e => { e.stopPropagation(); setRenamingId(file.id); }}
                        className="p-0.5 rounded hover:bg-white/10"
                        title="Rename (F2)"
                      >
                        <PencilIcon size={10} style={{ color: T.muted }} />
                      </button>
                    )}
                    <button
                      onClick={e => { e.stopPropagation(); handleContextMenu(e, file.id); }}
                      className="p-0.5 rounded hover:bg-white/10"
                      title="More actions"
                    >
                      <MoreHorizontalIcon size={10} style={{ color: T.muted }} />
                    </button>
                    {canEdit && files.length > 1 && (
                      <button
                        onClick={e => { e.stopPropagation(); onDelete(file.id); }}
                        className="p-0.5 rounded hover:bg-white/10"
                        title="Delete"
                      >
                        <XIcon size={10} style={{ color: "#f85149" }} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* New file inline input */}
          {newFileMode && (
            <div className="flex items-center gap-1.5 px-2 py-1"
              style={{ background: T.accent + "12", borderLeft: `2px solid ${T.accent}` }}>
              <FileIcon size={11} style={{ color: T.muted }} />
              <input
                ref={newInputRef}
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter")  confirmNew();
                  if (e.key === "Escape") cancelNew();
                  e.stopPropagation();
                }}
                onBlur={confirmNew}
                className="flex-1 outline-none rounded px-1 text-xs"
                style={{
                  background: "#0d1117", color: "#e6edf3",
                  border: "1px solid #388bfd", minWidth: 0,
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Context menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextItems(contextMenu.fileId)}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}

// ── Enhanced tab bar ─────────────────────────────────────────────────────────
/**
 * A tab bar that supports double-click rename, close, right-click context menu.
 * Props same as FileExplorer (files, activeFileId, onSelect, onNew, onRename, onClose, onDuplicate, canEdit, theme)
 */
export function FileTabs({
  files,
  activeFileId,
  onSelect,
  onNew,
  onClose,
  onRename,
  onDuplicate,
  canEdit = true,
  theme,
  children, // extra right-side toolbar
}) {
  const T = theme || { bg:"#0d1117", panel:"#161b22", rail:"#21262d", border:"#30363d", text:"#e6edf3", muted:"#8b949e", accent:"#388bfd" };
  const [renamingId, setRenamingId] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);

  const contextItems = (fileId) => [
    canEdit && {
      label: "Rename",
      icon: PencilIcon,
      shortcut: "Double-click",
      onClick: () => setRenamingId(fileId),
    },
    {
      label: "Duplicate",
      icon: CopyIcon,
      onClick: () => onDuplicate?.(fileId),
    },
    "---",
    canEdit && files.length > 1 && {
      label: "Close",
      icon: XIcon,
      danger: true,
      onClick: () => onClose?.(fileId),
    },
  ].filter(Boolean);

  return (
    <div className="flex items-center overflow-x-auto shrink-0"
      style={{ background: T.panel, borderBottom: `1px solid ${T.border}`, minHeight: 36 }}>

      {files.map(file => {
        const isActive   = file.id === activeFileId;
        const isRenaming = renamingId === file.id;

        return (
          <div key={file.id}
            onClick={() => onSelect(file.id)}
            onDoubleClick={() => { if (canEdit) setRenamingId(file.id); }}
            onContextMenu={e => { e.preventDefault(); setContextMenu({ x: e.clientX, y: e.clientY, fileId: file.id }); }}
            className="flex items-center gap-1.5 px-3 py-1.5 cursor-pointer border-r text-xs group shrink-0 transition"
            style={{
              borderColor: T.border,
              background: isActive ? T.bg : "transparent",
              borderTop: isActive ? `2px solid ${T.accent}` : "2px solid transparent",
              color: isActive ? T.text : T.muted,
              minWidth: 80, maxWidth: 180,
            }}
          >
            <FileTypeBadge lang={file.language} />

            {isRenaming ? (
              <InlineRename
                value={file.name}
                onConfirm={n => { onRename?.(file.id, n); setRenamingId(null); }}
                onCancel={() => setRenamingId(null)}
              />
            ) : (
              <span className="flex-1 truncate text-xs" title={file.name}>{file.name}</span>
            )}

            {!isRenaming && files.length > 1 && (
              <button
                onClick={e => { e.stopPropagation(); onClose?.(file.id); }}
                className="opacity-0 group-hover:opacity-100 shrink-0 transition rounded hover:bg-white/10 p-0.5"
              >
                <XIcon size={10} style={{ color: T.muted }} />
              </button>
            )}
          </div>
        );
      })}

      {/* New tab button */}
      {canEdit && (
        <button onClick={onNew}
          className="px-3 h-full text-xs transition hover:bg-white/5 shrink-0"
          style={{ color: T.muted }}
          title="New File (Ctrl+N)"
        >
          <PlusIcon size={12} />
        </button>
      )}

      <div className="flex-1" />
      {children}

      {/* Context menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextItems(contextMenu.fileId)}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}

export default FileExplorer;
