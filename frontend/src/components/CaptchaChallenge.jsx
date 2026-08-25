import { useState, useEffect, useCallback } from "react";
import { RefreshCwIcon, ShieldCheckIcon, AlertCircleIcon } from "lucide-react";
import axiosInstance from "../lib/axios";

function useCaptcha() {
  const [token, setToken]       = useState(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer]     = useState("");
  const [verified, setVerified] = useState(false);
  const [error, setError]       = useState("");
  const [loading, setLoading]   = useState(false);

  const fetchCaptcha = useCallback(async () => {
    try {
      const { data } = await axiosInstance.get("/auth/captcha");
      setToken(data.token);
      setQuestion(data.question);
      setAnswer("");
      setError("");
      setVerified(false);
    } catch {
      setError("Failed to load CAPTCHA. Please refresh.");
    }
  }, []);

  useEffect(() => { fetchCaptcha(); }, [fetchCaptcha]);

  const verify = async () => {
    if (!answer.trim()) { setError("Please enter an answer."); return false; }
    setLoading(true);
    try {
      const { data } = await axiosInstance.post("/auth/captcha/verify", { token, answer });
      if (data.ok) {
        setVerified(true);
        setError("");
        return true;
      } else {
        setError(data.reason || "Incorrect answer.");
        fetchCaptcha();
        return false;
      }
    } catch {
      setError("Verification failed. Please try again.");
      fetchCaptcha();
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { question, answer, setAnswer, verify, verified, error, loading, refresh: fetchCaptcha };
}

// ── Inline CAPTCHA widget ─────────────────────────────────────────────────────
export function CaptchaChallenge({ onVerified, compact = false }) {
  const { question, answer, setAnswer, verify, verified, error, loading, refresh } = useCaptcha();

  const handleVerify = async () => {
    const ok = await verify();
    if (ok && onVerified) onVerified();
  };

  if (verified) {
    return (
      <div className="flex items-center gap-2 text-success text-sm font-medium py-2">
        <ShieldCheckIcon className="size-5" />
        Verified — you're human ✓
      </div>
    );
  }

  return (
    <div className={`border border-base-300 rounded-xl p-4 bg-base-100 ${compact ? "text-sm" : ""}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="font-semibold text-sm flex items-center gap-2">
          <ShieldCheckIcon className="size-4 text-primary" />
          Security Check
        </span>
        <button onClick={refresh} className="text-base-content/40 hover:text-base-content transition" title="Refresh">
          <RefreshCwIcon className="size-3.5" />
        </button>
      </div>
      <p className="text-base-content/80 mb-3 font-mono bg-base-200 rounded-lg px-3 py-2 text-center text-sm tracking-wide">
        {question || "Loading..."}
      </p>
      <div className="flex gap-2">
        <input
          type="text"
          className={`input input-bordered input-sm flex-1 ${error ? "input-error" : ""}`}
          placeholder="Your answer"
          value={answer}
          onChange={e => setAnswer(e.target.value)}
          onKeyDown={e => e.key === "Enter" && handleVerify()}
          maxLength={10}
        />
        <button
          className="btn btn-primary btn-sm"
          onClick={handleVerify}
          disabled={loading || !answer.trim()}
        >
          {loading ? <span className="loading loading-spinner loading-xs" /> : "Verify"}
        </button>
      </div>
      {error && (
        <div className="flex items-center gap-1.5 mt-2 text-error text-xs">
          <AlertCircleIcon className="size-3.5 shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}

export default CaptchaChallenge;
