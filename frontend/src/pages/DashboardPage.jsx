import { useNavigate } from "react-router";
import { useState } from "react";
import { useCreateSession, useMyRecentSessions } from "../hooks/useSessions";
import { useCurrentUser } from "../hooks/useCurrentUser";

import Navbar from "../components/Navbar";
import WelcomeSection from "../components/WelcomeSection";
import RecentSessions from "../components/RecentSessions";
import CreateMeetingModal from "../components/CreateMeetingModal";
import toast from "react-hot-toast";
import {
  UserIcon, CalendarIcon, CodeIcon, VideoIcon,
  FlaskConicalIcon, TrophyIcon, ArrowRightIcon, PlayIcon,
} from "lucide-react";

function UserBannerSkeleton() {
  return (
    <div className="bg-base-100/60 border border-base-300 rounded-2xl px-5 py-3 mb-6 flex items-center gap-4 flex-wrap animate-pulse">
      <div className="flex items-center gap-3">
        <div className="size-9 rounded-full bg-base-300" />
        <div>
          <div className="h-3 w-28 bg-base-300 rounded mb-2" />
          <div className="h-2.5 w-40 bg-base-300 rounded" />
        </div>
      </div>
      <div className="ml-auto flex items-center gap-3 flex-wrap">
        <div className="h-5 w-24 bg-base-300 rounded-full" />
        <div className="h-5 w-28 bg-base-300 rounded-full" />
        <div className="h-5 w-14 bg-base-300 rounded-full" />
      </div>
    </div>
  );
}

function PersonalStatsSkeleton() {
  return (
    <div className="grid grid-cols-3 gap-4 mb-6">
      {[0, 1, 2].map((idx) => (
        <div key={idx} className="card bg-base-100 border border-base-300">
          <div className="card-body p-5 animate-pulse">
            <div className="h-10 w-10 rounded-xl bg-base-300 mb-3" />
            <div className="h-8 w-14 bg-base-300 rounded mb-2" />
            <div className="h-3 w-20 bg-base-300 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

function UserBanner({ dbUser }) {
  if (!dbUser) return null;
  const joined = dbUser.createdAt
    ? new Date(dbUser.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })
    : null;
  const lastLogin = dbUser.lastLogin
    ? new Date(dbUser.lastLogin).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
    : null;
  return (
    <div className="bg-base-100/60 border border-base-300 rounded-2xl px-5 py-3 mb-6 flex items-center gap-4 flex-wrap">
      <div className="flex items-center gap-3">
        {dbUser.profileImage
          ? <img src={dbUser.profileImage} alt={dbUser.name} className="size-9 rounded-full border border-base-300 object-cover" />
          : <div className="size-9 rounded-full bg-primary/20 flex items-center justify-center"><UserIcon className="size-4 text-primary" /></div>
        }
        <div>
          <p className="font-semibold text-sm">{dbUser.name}</p>
          <p className="text-xs text-base-content/50">{dbUser.email}</p>
        </div>
      </div>
      <div className="flex items-center gap-4 ml-auto flex-wrap text-xs text-base-content/50">
        {joined && <span className="flex items-center gap-1"><CalendarIcon className="size-3" /> Joined {joined}</span>}
        {lastLogin && <span className="flex items-center gap-1"><CodeIcon className="size-3" /> Last login {lastLogin}</span>}
        <span className="badge badge-outline badge-sm capitalize">{dbUser.role || "user"}</span>
      </div>
    </div>
  );
}

function PersonalStats({ sessions }) {
  const total     = sessions.length;
  const active    = sessions.filter(s => s.status === "active").length;
  const completed = sessions.filter(s => s.status !== "active").length;
  const items = [
    { label: "My Sessions",  value: total,     icon: VideoIcon,    color: "text-primary",   bg: "bg-primary/10" },
    { label: "Active Now",   value: active,    icon: PlayIcon,     color: "text-success",   bg: "bg-success/10" },
    { label: "Completed",    value: completed, icon: TrophyIcon,   color: "text-secondary", bg: "bg-secondary/10" },
  ];
  return (
    <div className="grid grid-cols-3 gap-4 mb-6">
      {items.map(({ label, value, icon: Icon, color, bg }) => (
        <div key={label} className="card bg-base-100 border border-base-300 hover:border-primary/30 transition-all duration-200 hover:shadow-md">
          <div className="card-body p-5">
            <div className={`p-2.5 rounded-xl ${bg} w-fit mb-3`}><Icon className={`size-5 ${color}`} /></div>
            <div className={`text-3xl font-black tracking-tight ${color}`}>{value}</div>
            <div className="text-xs text-base-content/50 mt-1 font-medium">{label}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function QuickActions({ onCreateSession }) {
  const navigate = useNavigate();
  const actions = [
    { label: "New Meeting",      desc: "Start a collaborative session",  icon: VideoIcon,      gradient: "from-secondary to-primary",   border: "border-secondary/20 hover:border-primary/40",   onClick: onCreateSession },
    { label: "Playground",       desc: "Code in 25+ languages",          icon: FlaskConicalIcon, gradient: "from-accent to-primary",    border: "border-accent/20 hover:border-accent/40",       onClick: () => navigate("/playground") },
    { label: "Browse Meetings",  desc: "Find & join active sessions",    icon: VideoIcon,      gradient: "from-info to-accent",         border: "border-info/20 hover:border-info/40",           onClick: () => navigate("/meetings") },
  ];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
      {actions.map(({ label, desc, icon: Icon, gradient, border, onClick }) => (
        <button key={label} onClick={onClick}
          className={`group card bg-base-100 border-2 ${border} transition-all text-left`}>
          <div className="card-body p-5">
            <div className={`p-2.5 bg-gradient-to-br ${gradient} rounded-xl shadow w-fit mb-3`}>
              <Icon className="size-5 text-white" />
            </div>
            <p className="font-bold">{label}</p>
            <p className="text-xs text-base-content/50">{desc}</p>
            <ArrowRightIcon className="size-4 mt-2 text-base-content/30 group-hover:translate-x-1 transition-transform" />
          </div>
        </button>
      ))}
    </div>
  );
}

function DashboardPage() {
  const navigate = useNavigate();
  const { user: dbUser, loading: loadingUser } = useCurrentUser();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [meetingConfig, setMeetingConfig] = useState({
    name: "", language: "javascript", type: "public", maxParticipants: 10,
    passwordEnabled: false, password: "", waitingRoomEnabled: false,
    e2eEnabled: false, geoEnabled: false, allowedCountries: [],
  });
  const createSessionMutation = useCreateSession();
  const { data: recentData, isLoading: loadingRecent } = useMyRecentSessions();
  const recentSessions = recentData?.sessions || [];

  const handleCreateMeeting = () => {
    if (!meetingConfig.name.trim()) { toast.error("Please enter a meeting name"); return; }
    if (meetingConfig.passwordEnabled && (!meetingConfig.password || meetingConfig.password.length < 4)) {
      toast.error("Meeting password must be at least 4 characters"); return;
    }
    createSessionMutation.mutate(
      {
        problem: meetingConfig.name.trim(), difficulty: "easy",
        language: meetingConfig.language, maxParticipants: meetingConfig.maxParticipants,
        type: meetingConfig.type,
        password: meetingConfig.passwordEnabled ? meetingConfig.password : undefined,
        waitingRoomEnabled: meetingConfig.waitingRoomEnabled, e2eEnabled: meetingConfig.e2eEnabled,
        geoRestriction: meetingConfig.geoEnabled ? { enabled: true, allowedCountries: meetingConfig.allowedCountries } : { enabled: false },
      },
      { onSuccess: (data) => { setShowCreateModal(false); navigate(`/session/${data.session._id}`); } }
    );
  };

  return (
    <>
      <div className="min-h-screen bg-base-300 pt-14">
        <Navbar />
        <WelcomeSection onCreateSession={() => setShowCreateModal(true)} />
        <div className="container mx-auto px-6 pb-16">
          {loadingUser ? <UserBannerSkeleton /> : <UserBanner dbUser={dbUser} />}
          {loadingRecent ? <PersonalStatsSkeleton /> : <PersonalStats sessions={recentSessions} />}
          <QuickActions onCreateSession={() => setShowCreateModal(true)} />
          <RecentSessions sessions={recentSessions} isLoading={loadingRecent} />
        </div>
      </div>
      <CreateMeetingModal
        isOpen={showCreateModal} onClose={() => setShowCreateModal(false)}
        meetingConfig={meetingConfig} setMeetingConfig={setMeetingConfig}
        onCreateMeeting={handleCreateMeeting} isCreating={createSessionMutation.isPending}
      />
    </>
  );
}

export default DashboardPage;
