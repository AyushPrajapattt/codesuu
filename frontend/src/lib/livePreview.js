const WEB_LANGUAGES = new Set(["html", "css", "javascript"]);

const EXTENSION_TO_LANG = {
  html: "html",
  htm: "html",
  css: "css",
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
};

const FALLBACK_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>codesuu Live Preview</title>
  </head>
  <body>
    <main id="app" style="font-family: system-ui, sans-serif; padding: 16px;">
      <h1 style="margin: 0 0 8px; font-size: 22px;">Live Preview</h1>
      <p style="margin: 0; color: #4b5563; line-height: 1.5;">
        Add an <code>index.html</code> file to control markup. CSS and JavaScript files
        in this workspace are auto-injected into the preview.
      </p>
    </main>
  </body>
</html>`;

function getFileExtension(name = "") {
  const dot = name.lastIndexOf(".");
  if (dot < 0) return "";
  return name.slice(dot + 1).toLowerCase();
}

export function inferWebLanguage(file) {
  if (!file || typeof file !== "object") return null;

  if (typeof file.language === "string") {
    const normalized = file.language.toLowerCase();
    if (WEB_LANGUAGES.has(normalized)) return normalized;
  }

  if (typeof file.name === "string") {
    const ext = getFileExtension(file.name);
    return EXTENSION_TO_LANG[ext] || null;
  }

  return null;
}

function escapeScriptContent(code = "") {
  return String(code).replace(/<\/script/gi, "<\\/script");
}

function injectIntoHtml(htmlDoc, cssBundle, jsBundle) {
  const styleTag = cssBundle.trim()
    ? `\n<style id="codesuu-live-preview-style">\n${cssBundle}\n</style>\n`
    : "";

  const scriptTag = jsBundle.trim()
    ? `\n<script id="codesuu-live-preview-script">\n${escapeScriptContent(jsBundle)}\n</script>\n`
    : "";

  let doc = htmlDoc;

  if (styleTag) {
    if (/<\/head>/i.test(doc)) {
      doc = doc.replace(/<\/head>/i, `${styleTag}</head>`);
    } else if (/<body[^>]*>/i.test(doc)) {
      doc = doc.replace(/<body[^>]*>/i, `${styleTag}$&`);
    } else {
      doc = `${styleTag}${doc}`;
    }
  }

  if (scriptTag) {
    if (/<\/body>/i.test(doc)) {
      doc = doc.replace(/<\/body>/i, `${scriptTag}</body>`);
    } else {
      doc = `${doc}${scriptTag}`;
    }
  }

  return doc;
}

function normalizeFiles(files) {
  if (!Array.isArray(files)) return [];
  return files.filter(Boolean).map((file) => ({
    ...file,
    code: typeof file.code === "string" ? file.code : "",
    name: typeof file.name === "string" ? file.name : "",
  }));
}

function selectHtmlSource(files, activeFileId) {
  const htmlFiles = files.filter((file) => inferWebLanguage(file) === "html");
  if (!htmlFiles.length) return "";

  const activeHtml = htmlFiles.find((file) => file.id === activeFileId);
  if (activeHtml) return activeHtml.code;

  const indexHtml = htmlFiles.find((file) => file.name.toLowerCase() === "index.html");
  if (indexHtml) return indexHtml.code;

  return htmlFiles[0].code;
}

export function buildLivePreviewDocument(files, activeFileId) {
  const normalizedFiles = normalizeFiles(files);

  const htmlSource = selectHtmlSource(normalizedFiles, activeFileId).trim();
  const cssBundle = normalizedFiles
    .filter((file) => inferWebLanguage(file) === "css")
    .map((file) => `/* ${file.name || "style.css"} */\n${file.code}`)
    .join("\n\n");

  const jsBundle = normalizedFiles
    .filter((file) => inferWebLanguage(file) === "javascript")
    .map((file) => `// ${file.name || "script.js"}\n${file.code}`)
    .join("\n\n");

  const baseHtml = htmlSource || FALLBACK_HTML;
  return injectIntoHtml(baseHtml, cssBundle, jsBundle);
}

export function isPreviewSupported(file, files = []) {
  const language = inferWebLanguage(file);
  if (!language) return false;
  if (language === "html" || language === "css") return true;
  if (language !== "javascript") return false;

  const hasHtmlFile = Array.isArray(files) && files.some((entry) => inferWebLanguage(entry) === "html");
  return hasHtmlFile;
}
