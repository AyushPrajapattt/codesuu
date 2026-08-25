import { useEffect, useMemo, useState } from "react";
import { Loader2Icon, RefreshCwIcon } from "lucide-react";
import { buildLivePreviewDocument } from "../lib/livePreview";

function LivePreviewPane({ files, activeFileId, theme }) {
  const T = theme || {
    panel: "#161b22",
    border: "#30363d",
    text: "#e6edf3",
    muted: "#8b949e",
  };

  const [doc, setDoc] = useState(() => buildLivePreviewDocument(files, activeFileId));
  const [isRefreshing, setIsRefreshing] = useState(false);

  const nextDoc = useMemo(
    () => buildLivePreviewDocument(files, activeFileId),
    [files, activeFileId]
  );

  useEffect(() => {
    setIsRefreshing(true);
    const timer = setTimeout(() => {
      setDoc(nextDoc);
      setIsRefreshing(false);
    }, 140);

    return () => clearTimeout(timer);
  }, [nextDoc]);

  const refreshNow = () => {
    setDoc(buildLivePreviewDocument(files, activeFileId));
    setIsRefreshing(false);
  };

  return (
    <div className="h-full flex flex-col" style={{ background: T.panel }}>
      <div
        className="flex items-center justify-between px-3 shrink-0"
        style={{
          height: 32,
          borderBottom: `1px solid ${T.border}`,
          background: "#111922",
        }}
      >
        <div className="flex items-center gap-2 text-xs" style={{ color: T.text }}>
          <span className="font-semibold tracking-wide">Live Preview</span>
          {isRefreshing && <Loader2Icon size={11} className="animate-spin" style={{ color: T.muted }} />}
        </div>

        <button
          onClick={refreshNow}
          title="Refresh preview"
          className="p-1 rounded transition hover:bg-white/10"
          style={{ color: T.muted }}
        >
          <RefreshCwIcon size={11} />
        </button>
      </div>

      <div className="flex-1 p-2" style={{ background: "#0d1117" }}>
        <iframe
          title="Live code preview"
          srcDoc={doc}
          sandbox="allow-scripts"
          className="w-full h-full rounded"
          style={{
            border: `1px solid ${T.border}`,
            background: "#ffffff",
          }}
        />
      </div>
    </div>
  );
}

export default LivePreviewPane;
