import { useState, useEffect, useRef } from "react";
import { MailIcon, ShieldCheckIcon, RefreshCwIcon, AlertCircleIcon } from "lucide-react";
import { sessionApi } from "../api/sessions";
import toast from "react-hot-toast";

export function OtpVerification({ email, onVerified, onSkip }) {
  const [otp, setOtp]           = useState(["", "", "", "", "", ""]);
  const [sending, setSending]   = useState(false);
  const [verifying, setVerify]  = useState(false);
  const [sent, setSent]         = useState(false);
  const [error, setError]       = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [devOtp, setDevOtp]     = useState(null); // dev helper
  const inputRefs               = useRef([]);

  useEffect(() => {
    if (cooldown > 0) {
      const t = setTimeout(() => setCooldown(c => c - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [cooldown]);

  const sendOtp = async () => {
    if (cooldown > 0) return;
    setSending(true);
    setError("");
    try {
      const data = await sessionApi.sendOtp(email);
      setSent(true);
      setCooldown(60);
      toast.success("OTP sent to your email");
      if (data.devOtp) setDevOtp(data.devOtp); // dev only
    } catch (e) {
      setError(e.response?.data?.reason || "Failed to send OTP");
    } finally {
      setSending(false);
    }
  };

  const handleInput = (i, val) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp];
    next[i] = val;
    setOtp(next);
    setError("");
    if (val && i < 5) inputRefs.current[i + 1]?.focus();
  };

  const handleKey = (i, e) => {
    if (e.key === "Backspace" && !otp[i] && i > 0) {
      inputRefs.current[i - 1]?.focus();
    }
    if (e.key === "ArrowLeft" && i > 0)  inputRefs.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < 5) inputRefs.current[i + 1]?.focus();
  };

  const handlePaste = (e) => {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (text.length === 6) {
      setOtp(text.split(""));
      inputRefs.current[5]?.focus();
    }
  };

  const verify = async () => {
    const code = otp.join("");
    if (code.length < 6) { setError("Enter the 6-digit code"); return; }
    setVerify(true);
    setError("");
    try {
      const data = await sessionApi.verifyOtp(email, code);
      if (data.ok) {
        toast.success("✅ Email verified!");
        onVerified?.();
      } else {
        setError(data.reason || "Incorrect code");
        setOtp(["", "", "", "", "", ""]);
        inputRefs.current[0]?.focus();
      }
    } catch (e) {
      setError(e.response?.data?.reason || "Verification failed");
    } finally {
      setVerify(false);
    }
  };

  return (
    <div className="card bg-base-100 border border-base-300 shadow-xl p-6 max-w-sm w-full mx-auto">
      <div className="flex flex-col items-center text-center mb-6">
        <div className="size-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-4">
          <MailIcon className="size-7 text-primary" />
        </div>
        <h3 className="text-xl font-black mb-1">Verify Your Email</h3>
        <p className="text-sm text-base-content/60">
          We'll send a 6-digit code to<br />
          <span className="font-semibold text-base-content">{email}</span>
        </p>
      </div>

      {!sent ? (
        <div className="space-y-4">
          <button
            onClick={sendOtp}
            disabled={sending}
            className="btn btn-primary w-full gap-2"
          >
            {sending ? <span className="loading loading-spinner loading-sm" /> : <MailIcon className="size-4" />}
            Send Verification Code
          </button>
          {onSkip && (
            <button onClick={onSkip} className="btn btn-ghost btn-sm w-full text-base-content/40">
              Skip for now
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-center text-base-content/50">
            Enter the 6-digit code sent to your email
          </p>

          {/* Dev helper */}
          {devOtp && (
            <div className="alert alert-warning py-2 text-xs">
              <span>🔧 Dev OTP: <strong>{devOtp}</strong></span>
            </div>
          )}

          {/* OTP boxes */}
          <div className="flex gap-2 justify-center" onPaste={handlePaste}>
            {otp.map((d, i) => (
              <input
                key={i}
                ref={el => inputRefs.current[i] = el}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={d}
                onChange={e => handleInput(i, e.target.value)}
                onKeyDown={e => handleKey(i, e)}
                className={`w-10 h-12 text-center text-xl font-bold border-2 rounded-xl outline-none transition
                  ${d ? "border-primary bg-primary/5" : "border-base-300"}
                  ${error ? "border-error" : ""}
                  focus:border-primary focus:bg-primary/5`}
              />
            ))}
          </div>

          {error && (
            <div className="flex items-center justify-center gap-1.5 text-error text-sm">
              <AlertCircleIcon className="size-4" />{error}
            </div>
          )}

          <button
            onClick={verify}
            disabled={verifying || otp.join("").length < 6}
            className="btn btn-primary w-full gap-2"
          >
            {verifying ? <span className="loading loading-spinner loading-sm" /> : <ShieldCheckIcon className="size-4" />}
            {verifying ? "Verifying..." : "Verify Code"}
          </button>

          <div className="flex items-center justify-center gap-2">
            <button
              onClick={sendOtp}
              disabled={cooldown > 0 || sending}
              className="btn btn-ghost btn-xs gap-1 text-base-content/50"
            >
              <RefreshCwIcon className="size-3" />
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default OtpVerification;
