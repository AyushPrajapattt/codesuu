import { useState, useCallback, useEffect, useRef } from "react";
import { STARTER_CODE, LANGUAGE_VERSIONS } from "../lib/onecompiler";

// ── Derive language from filename extension ────────────────────────────────────
export function langFromFilename(name) {
  const ext = name.split(".").pop()?.toLowerCase();
  const match = Object.entries(LANGUAGE_VERSIONS).find(([, v]) => v.ext === ext);
  return match?.[0] || null;
}

// ── Ensure unique filename within a list ──────────────────────────────────────
function uniqueName(desired, existingNames) {
  if (!existingNames.includes(desired)) return desired;
  const dot = desired.lastIndexOf(".");
  const base = dot > 0 ? desired.slice(0, dot) : desired;
  const ext  = dot > 0 ? desired.slice(dot)    : "";
  let i = 2;
  while (existingNames.includes(`${base}_${i}${ext}`)) i++;
  return `${base}_${i}${ext}`;
}

function normalizeFiles(rawFiles, fallbackLanguage = "javascript") {
  if (!Array.isArray(rawFiles)) return [];

  const usedIds = new Set();
  const usedNames = [];
  const normalized = [];

  rawFiles.forEach((file, index) => {
    if (!file || typeof file !== "object") return;

    const language = LANGUAGE_VERSIONS[file.language] ? file.language : fallbackLanguage;
    const ext = LANGUAGE_VERSIONS[language]?.ext || "txt";
    const requestedName = typeof file.name === "string" && file.name.trim()
      ? file.name.trim()
      : `file_${index + 1}.${ext}`;
    const finalName = uniqueName(
      requestedName.includes(".") ? requestedName : `${requestedName}.${ext}`,
      usedNames
    );

    const baseId = typeof file.id === "string" && file.id.trim()
      ? file.id.trim()
      : `file_${Date.now()}_${index}`;
    let finalId = baseId;
    let suffix = 2;
    while (usedIds.has(finalId)) {
      finalId = `${baseId}_${suffix}`;
      suffix += 1;
    }

    usedIds.add(finalId);
    usedNames.push(finalName);
    normalized.push({
      id: finalId,
      name: finalName,
      language,
      code: typeof file.code === "string" ? file.code : (STARTER_CODE[language] || ""),
    });
  });

  return normalized;
}

function getInitialWorkspace({ persistKey, initFile, fallbackLanguage }) {
  const fallback = { files: [initFile], activeFileId: initFile.id };
  if (!persistKey || typeof window === "undefined") return fallback;

  try {
    const raw = localStorage.getItem(persistKey);
    if (!raw) return fallback;

    const parsed = JSON.parse(raw);
    const files = normalizeFiles(parsed?.files, fallbackLanguage);
    if (!files.length) return fallback;

    const activeFileId = typeof parsed?.activeFileId === "string" && files.some(f => f.id === parsed.activeFileId)
      ? parsed.activeFileId
      : files[0].id;

    return { files, activeFileId };
  } catch {
    return fallback;
  }
}

export function useFileSystem(initialLanguage = "javascript", options = {}) {
  const { persistKey = null } = options;
  const fallbackLanguage = LANGUAGE_VERSIONS[initialLanguage] ? initialLanguage : "javascript";
  const ext0    = LANGUAGE_VERSIONS[fallbackLanguage]?.ext || "js";
  const initFile = {
    id: "main",
    name: `main.${ext0}`,
    language: fallbackLanguage,
    code: STARTER_CODE[fallbackLanguage] || "",
  };

  const initialWorkspaceRef = useRef(null);
  if (!initialWorkspaceRef.current) {
    initialWorkspaceRef.current = getInitialWorkspace({
      persistKey,
      initFile,
      fallbackLanguage,
    });
  }

  const [files, setFiles]         = useState(initialWorkspaceRef.current.files);
  const [activeFileId, setActive] = useState(initialWorkspaceRef.current.activeFileId);

  const activeFile = files.find(f => f.id === activeFileId) || files[0] || initFile;

  useEffect(() => {
    if (!persistKey || typeof window === "undefined") return;
    try {
      localStorage.setItem(
        persistKey,
        JSON.stringify({ files, activeFileId, updatedAt: Date.now() })
      );
    } catch (error) {
      console.debug("[useFileSystem] Persist failed:", error?.message || error);
    }
  }, [persistKey, files, activeFileId]);

  // ── Switch active file ────────────────────────────────────────────────────
  const switchFile = useCallback((id) => setActive(id), []);

  // ── Update code for any file ──────────────────────────────────────────────
  const updateCode = useCallback((id, code) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, code } : f));
  }, []);

  // ── Change language (also updates extension in filename) ──────────────────
  const updateLanguage = useCallback((id, lang) => {
    const newExt = LANGUAGE_VERSIONS[lang]?.ext || "txt";
    setFiles(prev => {
      const existing = prev.find(f => f.id === id);
      if (!existing) return prev;
      const dot     = existing.name.lastIndexOf(".");
      const base    = dot > 0 ? existing.name.slice(0, dot) : existing.name;
      const newName = `${base}.${newExt}`;
      const others  = prev.filter(f => f.id !== id).map(f => f.name);
      return prev.map(f => f.id === id
        ? { ...f, language: lang, name: uniqueName(newName, others) }
        : f
      );
    });
  }, []);

  // ── Create file ───────────────────────────────────────────────────────────
  const createFile = useCallback((lang = null, customName = null) => {
    const language = lang || "javascript";
    const ext      = LANGUAGE_VERSIONS[language]?.ext || "js";
    const desired  = customName || `untitled.${ext}`;
    const id       = `file_${Date.now()}`;
    setFiles(prev => {
      const newName = uniqueName(desired, prev.map(f => f.name));
      const file = {
        id, name: newName, language,
        code: STARTER_CODE[language] || "",
      };
      return [...prev, file];
    });
    // Switch active file outside the setFiles updater to avoid anti-pattern
    setActive(id);
    return id;
  }, []);

  // ── Rename file ───────────────────────────────────────────────────────────
  const renameFile = useCallback((id, raw) => {
    const newName = raw.trim() || "untitled";
    setFiles(prev => {
      const others = prev.filter(f => f.id !== id).map(f => f.name);
      const final  = uniqueName(newName, others);
      // Auto-detect language from new extension
      const detectedLang = langFromFilename(final);
      return prev.map(f => f.id === id
        ? { ...f, name: final, ...(detectedLang ? { language: detectedLang } : {}) }
        : f
      );
    });
  }, []);

  // ── Delete file ───────────────────────────────────────────────────────────
  const deleteFile = useCallback((id) => {
    setFiles(prev => {
      if (prev.length === 1) return prev; // keep at least one file
      const next = prev.filter(f => f.id !== id);
      setActive(cur => {
        if (cur !== id) return cur;
        const idx = prev.findIndex(f => f.id === id);
        return (next[idx] ?? next[idx - 1] ?? next[0]).id;
      });
      return next;
    });
  }, []);

  // ── Duplicate file ────────────────────────────────────────────────────────
  const duplicateFile = useCallback((id) => {
    const newId = `file_${Date.now()}`;
    setFiles(prev => {
      const src  = prev.find(f => f.id === id);
      if (!src) return prev;
      const dot    = src.name.lastIndexOf(".");
      const base   = dot > 0 ? src.name.slice(0, dot) : src.name;
      const ext    = dot > 0 ? src.name.slice(dot)    : "";
      const copy   = {
        id: newId, name: uniqueName(`${base}_copy${ext}`, prev.map(f => f.name)),
        language: src.language, code: src.code,
      };
      const idx    = prev.findIndex(f => f.id === id);
      const next   = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setActive(newId);
  }, []);

  // ── Reorder files (drag) ──────────────────────────────────────────────────
  const reorderFiles = useCallback((fromIdx, toIdx) => {
    setFiles(prev => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  }, []);

  // ── Load snapshot (for late-joiners in session collab) ────────────────────
  const loadSnapshot = useCallback((snapshot) => {
    if (!snapshot?.files?.length) return;
    const normalized = normalizeFiles(snapshot.files, fallbackLanguage);
    if (!normalized.length) return;
    setFiles(normalized);
    const nextActive = typeof snapshot.activeFileId === "string" && normalized.some(f => f.id === snapshot.activeFileId)
      ? snapshot.activeFileId
      : normalized[0].id;
    setActive(nextActive);
  }, [fallbackLanguage]);

  return {
    files,
    setFiles,
    activeFileId,
    activeFile,
    switchFile,
    updateCode,
    updateLanguage,
    createFile,
    renameFile,
    deleteFile,
    duplicateFile,
    reorderFiles,
    loadSnapshot,
  };
}
