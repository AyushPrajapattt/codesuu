import { useUser } from "@clerk/clerk-react";
import { ArrowRightIcon, Code2Icon, FlaskConicalIcon, VideoIcon } from "lucide-react";
import { useNavigate } from "react-router";

function WelcomeSection({ onCreateSession }) {
  const { user } = useUser();
  const navigate = useNavigate();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const userName = user?.firstName || "Coder";

  return (
    <div className="relative overflow-hidden bg-gradient-to-br from-primary/5 via-base-200 to-secondary/5 border-b border-base-300">
      <div className="relative max-w-7xl mx-auto px-6 py-12">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow">
                <Code2Icon className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-4xl font-black bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
                {greeting}, {userName} 👋
              </h1>
            </div>
            <p className="text-base-content/60 ml-16">Your collaborative coding hub — meet, code, and build together.</p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => navigate("/playground")}
              className="btn btn-outline btn-primary gap-2"
            >
              <FlaskConicalIcon className="size-5" />
              Open Playground
            </button>
            <button
              onClick={onCreateSession}
              className="group px-6 py-3 bg-gradient-to-r from-secondary to-primary rounded-2xl transition-all duration-200 hover:opacity-90 shadow-lg flex items-center gap-3 text-white font-bold"
            >
              <VideoIcon className="w-5 h-5" />
              <span>New Meeting</span>
              <ArrowRightIcon className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WelcomeSection;
