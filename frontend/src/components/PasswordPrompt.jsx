import { useState } from "react";
import { KeyIcon, EyeIcon, EyeOffIcon, LockIcon, ShieldIcon, AlertCircleIcon } from "lucide-react";

export function PasswordPrompt({ sessionName, onSubmit, onCancel, isLoading, error }) {
  const [password, setPassword] = useState("");
  const [show, setShow]         = useState(false);

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-sm">
        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="size-12 rounded-xl bg-gradient-to-br from-warning/20 to-warning/5 border border-warning/30 flex items-center justify-center">
            <LockIcon className="size-6 text-warning" />
          </div>
          <div>
            <h3 className="font-bold text-lg">Password Required</h3>
            <p className="text-sm text-base-content/60 truncate max-w-48">{sessionName}</p>
          </div>
        </div>

        <p className="text-sm text-base-content/70 mb-4">
          The host has protected this meeting with a password. Enter it to join.
        </p>

        {/* Password input */}
        <div className="form-control mb-4">
          <div className="relative">
            <input
              type={show ? "text" : "password"}
              className={`input input-bordered w-full pr-10 ${error ? "input-error" : ""}`}
              placeholder="Meeting password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && password && onSubmit(password)}
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShow(v => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-base-content/40 hover:text-base-content"
            >
              {show ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
            </button>
          </div>
          {error && (
            <div className="flex items-center gap-2 mt-2 text-error text-sm">
              <AlertCircleIcon className="size-4 shrink-0" />
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-base-content/40 mb-5">
          <ShieldIcon className="size-3.5" />
          Password is never stored in plaintext
        </div>

        <div className="modal-action pt-0">
          <button className="btn btn-ghost" onClick={onCancel} disabled={isLoading}>
            Cancel
          </button>
          <button
            className="btn btn-primary gap-2"
            onClick={() => onSubmit(password)}
            disabled={!password || isLoading}
          >
            {isLoading
              ? <span className="loading loading-spinner loading-sm" />
              : <KeyIcon className="size-4" />}
            {isLoading ? "Joining..." : "Join Meeting"}
          </button>
        </div>
      </div>
      <div className="modal-backdrop" onClick={onCancel} />
    </div>
  );
}

export default PasswordPrompt;
