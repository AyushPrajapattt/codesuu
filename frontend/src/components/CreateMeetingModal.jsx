import { useEffect, useState } from "react";
import {
  VideoIcon, PlusIcon, LoaderIcon, GlobeIcon, LockIcon,
  UsersIcon, ShieldIcon, AlertTriangleIcon, CheckIcon, EyeIcon,
  EyeOffIcon, KeyIcon, ClockIcon, GlobeIcon as Globe2, InfoIcon,
} from "lucide-react";
import { LANGUAGE_DISPLAY } from "../lib/onecompiler";
import { checkContent, VIOLATION_LEVEL, COMMUNITY_GUIDELINES } from "../lib/contentModeration";
import { analyzeWithAI, THREAT_LEVEL } from "../lib/aiContentAnalyzer";
import CaptchaChallenge from "./CaptchaChallenge";

const CAPACITY_PRESETS = [
  { value: 2,   label: "1-on-1",  desc: "2 people"  },
  { value: 5,   label: "Small",   desc: "Up to 5"   },
  { value: 10,  label: "Medium",  desc: "Up to 10"  },
  { value: 25,  label: "Team",    desc: "Up to 25"  },
  { value: 50,  label: "Class",   desc: "Up to 50"  },
  { value: 100, label: "Webinar", desc: "Up to 100" },
];

const COUNTRY_LIST = [
  { code:"US",label:"United States"},{ code:"IN",label:"India"},{ code:"GB",label:"United Kingdom"},
  { code:"CA",label:"Canada"},{ code:"AU",label:"Australia"},{ code:"DE",label:"Germany"},
  { code:"FR",label:"France"},{ code:"JP",label:"Japan"},{ code:"SG",label:"Singapore"},
  { code:"BR",label:"Brazil"},{ code:"NL",label:"Netherlands"},{ code:"SE",label:"Sweden"},
  { code:"NO",label:"Norway"},{ code:"CH",label:"Switzerland"},{ code:"NZ",label:"New Zealand"},
];

export default function CreateMeetingModal({
  isOpen, onClose, meetingConfig, setMeetingConfig,
  onCreateMeeting, isCreating
}) {
  const [customCapacity, setCustomCapacity] = useState(false);
  const [agreedToGuidelines, setAgreedToGuidelines] = useState(false);
  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [showGuidelines, setShowGuidelines]   = useState(false);
  const [localNameError, setLocalNameError]   = useState(null);
  const [aiNameError, setAiNameError]         = useState(null);
  const [isNameScanning, setIsNameScanning]   = useState(false);
  const [showPassword, setShowPassword]       = useState(false);
  const [activeTab, setActiveTab]             = useState("basic"); // basic | security | advanced

  const handleNameChange = (e) => {
    const val = e.target.value;
    setMeetingConfig({ ...meetingConfig, name: val });
    setAiNameError(null);
    if (val.trim().length > 2) {
      const check = checkContent(val);
      setLocalNameError(check.level === VIOLATION_LEVEL.BLOCKED ? check.reason : null);
    } else {
      setLocalNameError(null);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const value = (meetingConfig?.name || "").trim();
    if (value.length < 3) {
      setIsNameScanning(false);
      setAiNameError(null);
      return;
    }

    if (localNameError) {
      setIsNameScanning(false);
      return;
    }

    let cancelled = false;
    setIsNameScanning(true);

    const timer = setTimeout(async () => {
      try {
        const analysis = await analyzeWithAI(value, "session_name");
        if (cancelled) return;

        if (
          analysis?.level === THREAT_LEVEL.CRITICAL ||
          analysis?.level === THREAT_LEVEL.BLOCKED ||
          analysis?.autoReport
        ) {
          setAiNameError(
            analysis?.reason ||
            "This meeting name violates our community safety guidelines."
          );
        } else {
          setAiNameError(null);
        }
      } catch {
        if (!cancelled) setAiNameError(null);
      } finally {
        if (!cancelled) setIsNameScanning(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, meetingConfig?.name, localNameError]);

  const nameError = localNameError || aiNameError;

  const canCreate =
    meetingConfig.name.trim() &&
    !nameError &&
    !isNameScanning &&
    agreedToGuidelines &&
    captchaVerified;

  if (!isOpen) return null;

  const cfg  = meetingConfig;
  const setCfg = (patch) => setMeetingConfig({ ...cfg, ...patch });

  const tab = (id, label, icon) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === id ? "bg-primary text-primary-content" : "text-base-content/60 hover:bg-base-200"}`}
    >
      {icon}{label}
    </button>
  );

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-2xl overflow-y-auto max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="size-11 rounded-xl bg-gradient-to-br from-secondary to-primary flex items-center justify-center shadow-lg">
            <VideoIcon className="size-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-xl">New Meeting Session</h3>
            <p className="text-sm text-base-content/60">Configure your secure collaborative room</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div className="badge badge-success gap-1 badge-sm"><ShieldIcon className="size-3" />Secured</div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-5 bg-base-200 rounded-xl p-1">
          {tab("basic",    "Basic",    <VideoIcon className="size-3.5" />)}
          {tab("security", "Security", <ShieldIcon className="size-3.5" />)}
          {tab("advanced", "Advanced", <Globe2 className="size-3.5" />)}
        </div>

        {/* ── BASIC TAB ── */}
        {activeTab === "basic" && (
          <div className="space-y-4">
            <div className="form-control">
              <label className="label"><span className="label-text font-semibold">Meeting Name *</span></label>
              <input type="text" className={`input input-bordered w-full ${nameError ? "input-error" : ""}`}
                placeholder="e.g. Weekly Code Review, Algorithm Study..."
                value={cfg.name} onChange={handleNameChange} maxLength={60} />
              {isNameScanning && !nameError && (
                <div className="text-xs text-base-content/60 mt-2 flex items-center gap-2">
                  <LoaderIcon className="size-3.5 animate-spin" />
                  AI safety check running...
                </div>
              )}
              {nameError && <div className="alert alert-error mt-2 py-2"><AlertTriangleIcon className="size-4 shrink-0" /><p className="text-xs">{nameError}</p></div>}
            </div>

            <div className="form-control">
              <label className="label"><span className="label-text font-semibold">Default Language</span></label>
              <select className="select select-bordered w-full" value={cfg.language} onChange={e => setCfg({ language: e.target.value })}>
                {Object.entries(LANGUAGE_DISPLAY).map(([k, l]) => <option key={k} value={k}>{l.icon} {l.name}</option>)}
              </select>
            </div>

            <div className="form-control">
              <label className="label"><span className="label-text font-semibold flex items-center gap-2"><UsersIcon className="size-4" />Capacity</span></label>
              <div className="grid grid-cols-3 gap-2 mb-2">
                {CAPACITY_PRESETS.map(p => (
                  <button key={p.value} type="button"
                    onClick={() => { setCfg({ maxParticipants: p.value }); setCustomCapacity(false); }}
                    className={`btn btn-sm flex-col h-auto py-2 gap-0 ${cfg.maxParticipants === p.value && !customCapacity ? "btn-primary" : "btn-outline"}`}>
                    <span className="font-bold">{p.label}</span><span className="text-xs opacity-70 normal-case">{p.desc}</span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input type="number" className="input input-bordered input-sm w-28" placeholder="Custom" min={2} max={100}
                  value={customCapacity ? cfg.maxParticipants : ""}
                  onChange={e => { setCfg({ maxParticipants: Math.min(100, Math.max(2, parseInt(e.target.value) || 2)) }); setCustomCapacity(true); }} />
                <span className="text-sm text-base-content/60">Custom (2–100)</span>
              </div>
            </div>

            <div className="form-control">
              <label className="label"><span className="label-text font-semibold">Visibility</span></label>
              <div className="grid grid-cols-2 gap-3">
                <button className={`btn btn-outline gap-2 ${cfg.type === "public" ? "btn-primary border-2" : ""}`} onClick={() => setCfg({ type: "public" })} type="button"><GlobeIcon className="size-4" />Public</button>
                <button className={`btn btn-outline gap-2 ${cfg.type === "private" ? "btn-secondary border-2" : ""}`} onClick={() => setCfg({ type: "private" })} type="button"><LockIcon className="size-4" />Private</button>
              </div>
            </div>
          </div>
        )}

        {/* ── SECURITY TAB ── */}
        {activeTab === "security" && (
          <div className="space-y-4">
            {/* Meeting Password */}
            <div className="card bg-base-200 p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2"><KeyIcon className="size-4 text-warning" /><span className="font-semibold text-sm">Meeting Password</span></div>
                <input type="checkbox" className="toggle toggle-warning toggle-sm"
                  checked={cfg.passwordEnabled || false}
                  onChange={e => setCfg({ passwordEnabled: e.target.checked, password: "" })} />
              </div>
              {cfg.passwordEnabled && (
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    className="input input-bordered input-sm w-full pr-10"
                    placeholder="Min 4 characters"
                    value={cfg.password || ""}
                    onChange={e => setCfg({ password: e.target.value })}
                    minLength={4} maxLength={32}
                  />
                  <button onClick={() => setShowPassword(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-base-content/40">
                    {showPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                  </button>
                </div>
              )}
              <p className="text-xs text-base-content/50 mt-2">Participants will be required to enter the password before joining.</p>
            </div>

            {/* Waiting Room */}
            <div className="card bg-base-200 p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2"><ClockIcon className="size-4 text-info" /><span className="font-semibold text-sm">Waiting Room</span></div>
                <input type="checkbox" className="toggle toggle-info toggle-sm"
                  checked={cfg.waitingRoomEnabled || false}
                  onChange={e => setCfg({ waitingRoomEnabled: e.target.checked })} />
              </div>
              <p className="text-xs text-base-content/50">Participants wait until you admit them. You control who enters.</p>
            </div>

            {/* E2E Encryption */}
            <div className="card bg-base-200 p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2"><LockIcon className="size-4 text-success" /><span className="font-semibold text-sm">End-to-End Encryption</span></div>
                <input type="checkbox" className="toggle toggle-success toggle-sm"
                  checked={cfg.e2eEnabled || false}
                  onChange={e => setCfg({ e2eEnabled: e.target.checked })} />
              </div>
              <p className="text-xs text-base-content/50">Chat messages are encrypted client-side (AES-256-GCM). Only session members can read them.</p>
            </div>
          </div>
        )}

        {/* ── ADVANCED TAB ── */}
        {activeTab === "advanced" && (
          <div className="space-y-4">
            {/* Geo Restriction */}
            <div className="card bg-base-200 p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2"><Globe2 className="size-4 text-accent" /><span className="font-semibold text-sm">Region Restriction</span></div>
                <input type="checkbox" className="toggle toggle-accent toggle-sm"
                  checked={cfg.geoEnabled || false}
                  onChange={e => setCfg({ geoEnabled: e.target.checked, allowedCountries: [] })} />
              </div>
              {cfg.geoEnabled && (
                <div>
                  <p className="text-xs text-base-content/60 mb-2">Select countries that can join this meeting:</p>
                  <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
                    {COUNTRY_LIST.map(c => (
                      <label key={c.code} className="flex items-center gap-2 text-xs cursor-pointer hover:bg-base-300 rounded px-2 py-1">
                        <input type="checkbox" className="checkbox checkbox-xs"
                          checked={(cfg.allowedCountries || []).includes(c.code)}
                          onChange={e => {
                            const cur = cfg.allowedCountries || [];
                            setCfg({ allowedCountries: e.target.checked ? [...cur, c.code] : cur.filter(x => x !== c.code) });
                          }} />
                        {c.label}
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <p className="text-xs text-base-content/50 mt-2">Restrict meeting access by geographic region.</p>
            </div>

            <div className="alert alert-info py-3 text-xs">
              <InfoIcon className="size-4 shrink-0" />
              <div>
                <p className="font-semibold">Platform-level restrictions</p>
                <p className="opacity-70">Some countries (North Korea, Iran, Syria, Cuba) are always blocked at the platform level regardless of your settings.</p>
              </div>
            </div>
          </div>
        )}

        <div className="divider my-4" />

        {/* CAPTCHA */}
        {!captchaVerified && (
          <div className="mb-4">
            <CaptchaChallenge onVerified={() => setCaptchaVerified(true)} />
          </div>
        )}

        {/* Guidelines */}
        <div className="border border-warning/40 rounded-xl p-4 bg-warning/5 mb-4">
          <div className="flex items-start gap-3">
            <ShieldIcon className="size-5 text-warning shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-sm mb-1">Community Safety Agreement</p>
              <button type="button" onClick={() => setShowGuidelines(v => !v)} className="text-xs text-primary flex items-center gap-1 mb-2">
                <InfoIcon className="size-3" />{showGuidelines ? "Hide" : "View"} guidelines
              </button>
              {showGuidelines && (
                <ul className="text-xs text-base-content/70 space-y-1 mb-3 bg-base-200 rounded-lg p-3">
                  {COMMUNITY_GUIDELINES.map((g, i) => <li key={i} className="flex items-start gap-2"><span className="text-warning mt-0.5">•</span>{g}</li>)}
                </ul>
              )}
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="checkbox checkbox-warning checkbox-sm" checked={agreedToGuidelines} onChange={e => setAgreedToGuidelines(e.target.checked)} />
                <span className="text-xs font-medium">I agree to the community safety guidelines and will use this platform responsibly.</span>
              </label>
            </div>
          </div>
        </div>

        {/* Summary */}
        {cfg.name && !nameError && (
          <div className="alert alert-info py-3 mb-4">
            <CheckIcon className="size-4 shrink-0" />
            <div className="text-sm">
              <p className="font-semibold">{cfg.name}</p>
              <p className="opacity-70 text-xs">
                {LANGUAGE_DISPLAY[cfg.language]?.name} · {cfg.maxParticipants} max
                {cfg.passwordEnabled ? " · 🔑 Password" : ""}
                {cfg.waitingRoomEnabled ? " · ⏳ Waiting Room" : ""}
                {cfg.e2eEnabled ? " · 🔒 E2E" : ""}
                {cfg.geoEnabled ? " · 🌍 Geo-restricted" : ""}
              </p>
            </div>
          </div>
        )}

        <div className="modal-action pt-0">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary gap-2" onClick={onCreateMeeting}
            disabled={isCreating || !canCreate}
            title={
              !captchaVerified
                ? "Please complete CAPTCHA"
                : !agreedToGuidelines
                  ? "Please agree to guidelines"
                  : isNameScanning
                    ? "Waiting for AI safety check"
                    : ""
            }>
            {isCreating ? <LoaderIcon className="size-4 animate-spin" /> : <PlusIcon className="size-4" />}
            {isCreating ? "Creating..." : "Start Meeting"}
          </button>
        </div>
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </div>
  );
}
