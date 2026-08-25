// ─── Code Execution via OneCompiler (RapidAPI) ────────────────────────────────
// Single reliable engine — no Piston, no Judge0 fallback chains.

const OC_URL = "https://onecompiler-apis.p.rapidapi.com/api/v1/run";

const OC_LANG_MAP = {
  javascript: "javascript", typescript: "typescript", python:  "python",
  java:       "java",       cpp:        "cpp",         c:       "c",
  csharp:     "csharp",     go:         "go",          rust:    "rust",
  ruby:       "ruby",       php:        "php",         swift:   "swift",
  kotlin:     "kotlin",     scala:      "scala",       r:       "r",
  perl:       "perl",       bash:       "bash",        lua:     "lua",
  dart:       "dart",       haskell:    "haskell",     elixir:  "elixir",
  nim:        "nim",        zig:        "zig",         clojure: "clojure",
  julia:      "julia",
};

const LANGUAGE_ALIASES = {
  py: "python",
  python3: "python",
  js: "javascript",
  ts: "typescript",
  "c++": "cpp",
  "c#": "csharp",
  shell: "bash",
  sh: "bash",
};

function normalizeLanguage(language) {
  if (typeof language !== "string") return "";
  const key = language.trim().toLowerCase();
  return LANGUAGE_ALIASES[key] || key;
}

// Default filename for each language.
// Java MUST be Main.java — the public class name must match the filename exactly.
// Other languages with similar constraints follow the same pattern.
const LANG_FILENAME = {
  java:       "Main.java",   // public class Main → Main.java (REQUIRED by Java spec)
  javascript: "main.js",
  typescript: "main.ts",
  python:     "main.py",
  cpp:        "main.cpp",
  c:          "main.c",
  csharp:     "Main.cs",
  go:         "main.go",
  rust:       "main.rs",
  ruby:       "main.rb",
  php:        "main.php",
  swift:      "main.swift",
  kotlin:     "main.kt",
  scala:      "main.scala",
  r:          "main.r",
  perl:       "main.pl",
  bash:       "main.sh",
  lua:        "main.lua",
  dart:       "main.dart",
  haskell:    "Main.hs",
  elixir:     "main.ex",
  nim:        "main.nim",
  zig:        "main.zig",
  clojure:    "main.clj",
  julia:      "main.jl",
};

function isRealKey(v) {
  if (!v || typeof v !== "string" || v.length < 10) return false;
  const fakes = ["your_", "placeholder", "undefined", "null", "xxx", "<your"];
  return !fakes.some(b => v.toLowerCase().includes(b));
}

async function timedFetch(url, opts, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

async function runOneCompiler(language, code, stdin, apiKey) {
  if (!isRealKey(apiKey)) {
    return {
      success: false,
      error:
        "⚠️  Compiler not configured — ONECOMPILER_API_KEY is missing.\n\n" +
        "To fix:\n" +
        "  1. Go to https://rapidapi.com/onecompiler-onecompiler-default/api/onecompiler-apis\n" +
        "  2. Sign up and subscribe to the FREE plan\n" +
        "  3. Copy your X-RapidAPI-Key\n" +
        "  4. Set ONECOMPILER_API_KEY=<your-key> in backend/.env\n" +
        "  5. Restart the backend server",
    };
  }

  const normalizedLanguage = normalizeLanguage(language);
  const ocLang  = OC_LANG_MAP[normalizedLanguage] || normalizedLanguage;
  const filename = LANG_FILENAME[normalizedLanguage] || `main.txt`;

  try {
    const res = await timedFetch(
      OC_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-RapidAPI-Key":  apiKey,
          "X-RapidAPI-Host": "onecompiler-apis.p.rapidapi.com",
        },
        body: JSON.stringify({
          language: ocLang,
          files: [{ name: filename, content: code }],
          stdin: stdin || "",
        }),
      },
      30_000
    );

    if (!res.ok) {
      const body = await res.text();
      if (res.status === 403 || res.status === 401)
        return { success: false, error: "OneCompiler API key is invalid or quota exceeded." };
      return { success: false, error: `OneCompiler returned HTTP ${res.status}: ${body.slice(0, 200)}` };
    }

    const d   = await res.json();
    const out = (d.stdout    || "").trim();
    const err = (d.stderr    || "").trim();
    const exc = (d.exception || "").trim();

    const apiSaidError = d.status === "error";
    // OneCompiler can sometimes return status="success" while stderr contains
    // compile/runtime failures (observed with Zig and some compiler errors).
    const STDERR_FAILURE_RE = /\b(error:|traceback|exception|syntaxerror|referenceerror|typeerror|nameerror|indexerror|keyerror|panic:|fatal error|runtime error|segmentation fault|stack overflow|compilation failed)\b/i;
    const stderrLooksFatal = Boolean(err) && STDERR_FAILURE_RE.test(err);

    if (apiSaidError || exc || stderrLooksFatal) {
      // Prefer the exception message; fall back to stderr for compile errors
      const errorMsg = exc || err || "Execution failed";
      return { success: false, output: out || null, error: errorMsg };
    }

    return {
      success: true,
      output:  out !== "" ? out : "(no output)",
      stderr:  err || null, // warnings — show but don't fail
    };
  } catch (e) {
    if (e.name === "AbortError")
      return { success: false, error: "Execution timed out (30s). Check for infinite loops." };
    console.error("OneCompiler error:", e.message);
    return { success: false, error: `Execution service error: ${e.message}` };
  }
}

// ── Status check (no auth required) ──────────────────────────────────────────
export function getExecuteStatus(req, res) {
  const key = process.env.ONECOMPILER_API_KEY;
  const configured = isRealKey(key);
  return res.json({
    configured,
    message: configured
      ? "Compiler is ready"
      : "ONECOMPILER_API_KEY is not set in backend/.env — get a free key at https://rapidapi.com/onecompiler-onecompiler-default/api/onecompiler-apis",
  });
}

// ── Main handler ──────────────────────────────────────────────────────────────
export async function executeCode(req, res) {
  try {
    const { language, code, stdin = "" } = req.body;
    const normalizedLanguage = normalizeLanguage(language);

    if (!normalizedLanguage || code === undefined || code === null)
      return res.status(400).json({ success: false, error: "language and code are required" });

    if (typeof code !== "string" || code.trim() === "")
      return res.status(400).json({ success: false, error: "Code cannot be empty" });

    if (!OC_LANG_MAP[normalizedLanguage])
      return res.status(400).json({
        success: false,
        error: `Language "${language}" is not supported. Supported: ${Object.keys(OC_LANG_MAP).join(", ")}`,
      });

    const result = await runOneCompiler(normalizedLanguage, code, stdin, process.env.ONECOMPILER_API_KEY);
    return res.json(result);

  } catch (err) {
    console.error("executeCode error:", err);
    res.status(500).json({ success: false, error: "Server error: " + err.message });
  }
}
