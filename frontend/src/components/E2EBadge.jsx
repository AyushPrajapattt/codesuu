import { useState, useEffect } from "react";
import { ShieldCheckIcon, LockIcon } from "lucide-react";
import { getEncryptionFingerprint } from "../lib/e2eEncryption";

export function E2EBadge({ sessionId, encryptionSalt, enabled }) {
  const [fingerprint, setFingerprint] = useState(null);
  const [showInfo, setShowInfo]       = useState(false);

  useEffect(() => {
    if (enabled && sessionId && encryptionSalt) {
      getEncryptionFingerprint(sessionId, encryptionSalt).then(setFingerprint);
    }
  }, [enabled, sessionId, encryptionSalt]);

  if (!enabled) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setShowInfo(v => !v)}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-success/20 text-success border border-success/40 hover:bg-success/30 transition"
      >
        <LockIcon className="size-3" />
        E2E Encrypted
      </button>

      {showInfo && (
        <div className="absolute top-8 right-0 w-72 bg-base-100 border border-base-300 rounded-xl shadow-2xl p-4 z-50">
          <div className="flex items-center gap-2 mb-2">
            <ShieldCheckIcon className="size-5 text-success" />
            <span className="font-bold text-sm">End-to-End Encrypted</span>
          </div>
          <p className="text-xs text-base-content/65 mb-3 leading-relaxed">
            All chat messages in this session are encrypted with AES-256-GCM before being sent. 
            Only session participants with the correct key can read them.
          </p>
          {fingerprint && (
            <div className="bg-base-200 rounded-lg p-2 text-center">
              <p className="text-xs text-base-content/50 mb-1">Session Fingerprint</p>
              <code className="text-xs font-mono font-bold text-success tracking-widest">{fingerprint}</code>
              <p className="text-xs text-base-content/40 mt-1">Compare with other participants to verify</p>
            </div>
          )}
          <button className="mt-2 text-xs text-base-content/40 w-full text-center" onClick={() => setShowInfo(false)}>Close</button>
        </div>
      )}
    </div>
  );
}
