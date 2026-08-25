import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import Navbar from "../components/Navbar";
import { useCreateSession, useMyRecentSessions } from "../hooks/useSessions";
import {
  VideoIcon, PlusIcon, ArrowRightIcon, ShieldIcon,
  HashIcon, LoaderIcon, Code2Icon, MicIcon, UsersIcon,
  LinkIcon, AlertTriangleIcon, CircleCheckIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import CreateMeetingModal from "../components/CreateMeetingModal";
import RecentSessions from "../components/RecentSessions";
import axiosInstance from "../lib/axios";

// ── Feature cards ─────────────────────────────────────────────────────────
const FEATURES = [
  { icon: VideoIcon,   label: "HD Video",       desc: "Crystal-clear quality", color: "text-secondary" },
  { icon: Code2Icon,   label: "25+ Languages",  desc: "Full compiler support", color: "text-primary" },
  { icon: MicIcon,     label: "Voice Chat",     desc: "Real-time audio",       color: "text-accent" },
  { icon: UsersIcon,   label: "Up to 100",      desc: "Large room capacity",   color: "text-success" },
  { icon: ShieldIcon,  label: "Trust & Safety", desc: "AI-monitored sessions", color: "text-warning" },
];

// ── Join Meeting Panel ─────────────────────────────────────────────────────
function JoinMeetingPanel() {
  const navigate = useNavigate();
  const [joinInput, setJoinInput] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");

  // Returns { type: "id"|"code", value } or null
  const parseInput = (input) => {
    const trimmed = input.trim();
    // URL containing a session id
    const urlMatch = trimmed.match(/\/session\/([a-f0-9]{24})/i);
    if (urlMatch) return { type: "id", value: urlMatch[1] };
    // Bare 24-hex MongoDB ObjectID
    if (/^[a-f0-9]{24}$/i.test(trimmed)) return { type: "id", value: trimmed };
    // Meeting code: ABC-XYZ-123 (3 segments of 3 alphanumeric chars separated by dashes)
    if (/^[A-Z0-9]{3}-[A-Z0-9]{3}-[A-Z0-9]{3}$/i.test(trimmed))
      return { type: "code", value: trimmed.toUpperCase() };
    return null;
  };

  const handleJoin = async () => {
    const parsed = parseInput(joinInput);
    if (!parsed) {
      setError("Enter a valid meeting ID, code (ABC-XYZ-123), or link.");
      return;
    }
    setError("");
    setJoining(true);
    try {
      if (parsed.type === "id") {
        const res = await axiosInstance.get(`/sessions/${parsed.value}`);
        if (res.data?.session) navigate(`/session/${parsed.value}`);
        else setError("Meeting not found.");
      } else {
        // Search by meeting code
        const res = await axiosInstance.get(`/sessions/search?code=${parsed.value}`);
        const sessions = res.data?.sessions;
        if (sessions?.length) navigate(`/session/${sessions[0]._id}`);
        else setError("Meeting code not found or session has ended.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Meeting not found or has ended.");
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="card bg-base-100 shadow-xl border border-base-300">
      <div className="card-body p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="size-10 rounded-xl bg-gradient-to-br from-accent to-info flex items-center justify-center">
            <LinkIcon className="size-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-lg">Join a Meeting</h3>
            <p className="text-sm text-base-content/60">Paste a meeting link or ID</p>
          </div>
        </div>

        <div className="flex gap-2">
          <div className="flex-1 relative">
            <HashIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-base-content/40" />
            <input
              type="text"
              className={`input input-bordered w-full pl-9 ${error ? "input-error" : ""}`}
              placeholder="Meeting ID, code (ABC-XYZ-123), or link..."
              value={joinInput}
              onChange={(e) => { setJoinInput(e.target.value); setError(""); }}
              onKeyDown={(e) => e.key === "Enter" && handleJoin()}
            />
          </div>
          <button
            className="btn btn-accent gap-2"
            onClick={handleJoin}
            disabled={joining || !joinInput.trim()}
          >
            {joining ? <LoaderIcon className="size-4 animate-spin" /> : <ArrowRightIcon className="size-4" />}
            Join
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 mt-2 text-error text-sm">
            <AlertTriangleIcon className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <p className="text-xs text-base-content/40 mt-2">
          You can also open a shared meeting link directly in your browser.
        </p>
      </div>
    </div>
  );
}

// ── Create Meeting Panel ───────────────────────────────────────────────────
function CreateMeetingPanel({ onOpenModal }) {
  return (
    <div className="card bg-gradient-to-br from-secondary/10 to-primary/10 border border-secondary/20 shadow-xl">
      <div className="card-body p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="size-10 rounded-xl bg-gradient-to-br from-secondary to-primary flex items-center justify-center shadow">
            <PlusIcon className="size-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-lg">New Meeting</h3>
            <p className="text-sm text-base-content/60">Create your collaborative coding room</p>
          </div>
        </div>

        <ul className="space-y-2 mb-5">
          {[
            "Invite up to 100 participants",
            "Shared collaborative code editor",
            "25+ language compilers built-in",
            "HD video & voice communication",
            "AI-monitored for platform safety",
          ].map((f) => (
            <li key={f} className="flex items-center gap-2 text-sm text-base-content/75">
              <CircleCheckIcon className="size-4 text-success shrink-0" />
              {f}
            </li>
          ))}
        </ul>

        <button
          onClick={onOpenModal}
          className="btn btn-lg w-full bg-gradient-to-r from-secondary to-primary text-white border-0 gap-2 hover:opacity-90 shadow-lg"
        >
          <VideoIcon className="size-5" />
          Create Meeting
        </button>
      </div>
    </div>
  );
}

// ── Safety Notice ──────────────────────────────────────────────────────────
function SafetyNotice() {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="card bg-base-100 border border-warning/30 shadow">
      <div className="card-body p-5">
        <div
          className="flex items-center justify-between cursor-pointer"
          onClick={() => setExpanded((v) => !v)}
        >
          <div className="flex items-center gap-2">
            <ShieldIcon className="size-5 text-warning" />
            <span className="font-semibold text-sm">Platform Safety & Trust</span>
          </div>
          <span className="text-xs text-base-content/50">{expanded ? "▲ Hide" : "▼ Show"}</span>
        </div>

        {expanded && (
          <div className="mt-3 space-y-2 text-xs text-base-content/65">
            <p>codesuu enforces a strict content policy across all sessions:</p>
            <ul className="space-y-1 pl-3">
              {[
                "Meeting names and chat are scanned for prohibited content.",
                "Sessions involving terrorism, extremism, exploitation, or illegal activity are immediately terminated.",
                "Violations are logged and reported to law enforcement when required.",
                "Users are permanently banned for serious violations.",
                "Report a meeting by clicking the ⚑ flag icon inside any session.",
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="text-warning mt-0.5">•</span>
                  {item}
                </li>
              ))}
            </ul>
            <p className="text-base-content/40 italic mt-2">
              Our automated monitoring system runs 24/7. By using codesuu Meet, you agree to our Terms of Service and Community Guidelines.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────
function MeetingsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [meetingConfig, setMeetingConfig] = useState({
    name: "", language: "javascript", type: "public", maxParticipants: 10,
    passwordEnabled: false, password: "",
    waitingRoomEnabled: false, e2eEnabled: false,
    geoEnabled: false, allowedCountries: [],
  });
  const createSessionMutation = useCreateSession();
  const { data: recentData, isLoading: loadingRecent } = useMyRecentSessions();
  const recentSessions = recentData?.sessions || [];
  const initialDetailSessionId = new URLSearchParams(location.search).get("details") || "";

  const clearDetailQuery = () => {
    if (!initialDetailSessionId) return;
    const params = new URLSearchParams(location.search);
    params.delete("details");
    const nextSearch = params.toString();
    navigate(`${location.pathname}${nextSearch ? `?${nextSearch}` : ""}`, { replace: true });
  };

  const handleCreateMeeting = () => {
    if (!meetingConfig.name.trim()) { toast.error("Please enter a meeting name"); return; }
    if (meetingConfig.passwordEnabled && (!meetingConfig.password || meetingConfig.password.length < 4)) {
      toast.error("Meeting password must be at least 4 characters"); return;
    }
    createSessionMutation.mutate(
      {
        problem: meetingConfig.name.trim(),
        difficulty: "easy",
        language: meetingConfig.language,
        type: meetingConfig.type,
        maxParticipants: meetingConfig.maxParticipants,
        password: meetingConfig.passwordEnabled ? meetingConfig.password : undefined,
        waitingRoomEnabled: meetingConfig.waitingRoomEnabled,
        e2eEnabled: meetingConfig.e2eEnabled,
        geoRestriction: meetingConfig.geoEnabled
          ? { enabled: true, allowedCountries: meetingConfig.allowedCountries }
          : { enabled: false },
      },
      { onSuccess: (data) => { setShowCreateModal(false); navigate(`/session/${data.session._id}`); } }
    );
  };

  return (
    <div className="min-h-screen bg-base-300 pt-14">
      <Navbar />

      {/* ── Hero ── */}
      <div className="relative overflow-hidden bg-gradient-to-br from-secondary/8 via-base-200 to-primary/8 border-b border-base-300">
        <div className="max-w-7xl mx-auto px-6 py-12">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <div className="badge badge-secondary badge-outline gap-1 mb-3">
                <VideoIcon className="size-3" /> Real-Time Coding
              </div>
              <h1 className="text-4xl font-black mb-2">
                <span style={{ background: "linear-gradient(120deg,#7c3aed,#6366f1,#0ea5e9)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
                  Meeting Sessions
                </span>
              </h1>
              <p className="text-base-content/60 max-w-lg">
                Host or join secure real-time coding sessions with HD video, collaborative editor, 25+ compilers, and advanced host controls.
              </p>
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="btn btn-lg bg-gradient-to-r from-secondary to-primary text-white border-0 gap-2 hover:opacity-90 shadow-xl shrink-0"
            >
              <PlusIcon className="size-5" /> New Meeting
            </button>
          </div>
        </div>
      </div>

      {/* ── Feature strip ── */}
      <div className="max-w-7xl mx-auto px-6 py-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {FEATURES.map(({ icon: Icon, label, desc, color }) => (
            <div key={label} className="card bg-base-100 shadow p-3 flex flex-row items-center gap-3">
              <Icon className={`size-7 ${color} shrink-0`} />
              <div>
                <p className="font-bold text-xs">{label}</p>
                <p className="text-[10px] text-base-content/55">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Main Grid ── */}
      <div className="max-w-7xl mx-auto px-6 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CreateMeetingPanel onOpenModal={() => setShowCreateModal(true)} />
          <div className="space-y-4">
            <JoinMeetingPanel />
            <SafetyNotice />
          </div>
        </div>

        <RecentSessions
          sessions={recentSessions}
          isLoading={loadingRecent}
          initialDetailSessionId={initialDetailSessionId}
          onDetailSessionHandled={clearDetailQuery}
        />

        {/* ── How it works ── */}
        <div className="mt-10">
          <h2 className="text-xl font-black mb-5 text-base-content/80">How It Works</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { step: "01", title: "Create a Room", desc: "Set a name, language, and capacity. Agree to community guidelines. Your room is ready in seconds.", color: "from-secondary to-primary" },
              { step: "02", title: "Share the Link", desc: "Copy your session URL and share it with collaborators. They paste the link in the Join panel.", color: "from-primary to-accent" },
              { step: "03", title: "Code Together", desc: "Real-time shared editor, HD video, voice chat, and a live compiler — everything in one place.", color: "from-accent to-success" },
            ].map(({ step, title, desc, color }) => (
              <div key={step} className="card bg-base-100 shadow p-5 flex gap-4">
                <div className={`size-10 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center font-black text-white text-sm shrink-0`}>
                  {step}
                </div>
                <div>
                  <p className="font-bold mb-1">{title}</p>
                  <p className="text-sm text-base-content/60">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <CreateMeetingModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        meetingConfig={meetingConfig}
        setMeetingConfig={setMeetingConfig}
        onCreateMeeting={handleCreateMeeting}
        isCreating={createSessionMutation.isPending}
      />
    </div>
  );
}

export default MeetingsPage;
