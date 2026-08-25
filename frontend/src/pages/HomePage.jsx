import { Link } from "react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRightIcon, CheckIcon, SparklesIcon, UsersIcon,
  VideoIcon, ZapIcon, FlaskConicalIcon, TerminalIcon, ShieldIcon,
  GlobeIcon, ArrowLeftRightIcon, CodeIcon, LockIcon, BrainCircuitIcon,
  PlayCircleIcon, LayersIcon,
  MonitorIcon, WifiIcon, UserCheckIcon,
  RocketIcon, GraduationCapIcon, BriefcaseIcon,
} from "lucide-react";
import BrandLogo from "../components/BrandLogo";
import ThemeSwitcher from "../components/ThemeSwitcher";
import { useTheme } from "../hooks/useTheme";

const gradText = {
  background: "linear-gradient(120deg,#6366f1,#8b5cf6 45%,#06b6d4)",
  WebkitBackgroundClip: "text",
  WebkitTextFillColor: "transparent",
  backgroundClip: "text",
};

function useInView(threshold = 0.15) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold }
    );
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, visible];
}

function WaveDivider({ flip = false, color = "#1a1f2e", baseColor = color }) {
  return (
    <div
      className={flip ? "rotate-180" : ""}
      style={{
        lineHeight: 0,
        overflow: "hidden",
        backgroundColor: baseColor,
        marginTop: "-2px",
        marginBottom: "-2px",
      }}
    >
      <svg viewBox="0 0 1440 60" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none"
        style={{ display: "block", width: "100%", height: "60px", verticalAlign: "top" }}>
        <path d="M0,30 C360,60 1080,0 1440,30 L1440,60 L0,60 Z" fill={color} />
      </svg>
    </div>
  );
}

function CollabIllustration() {
  return (
    <svg viewBox="0 0 420 280" fill="none" xmlns="http://www.w3.org/2000/svg"
      className="w-full max-w-lg mx-auto drop-shadow-2xl">
      <rect x="40" y="20" width="340" height="210" rx="14" fill="#1a1f2e" stroke="#4f46e5" strokeWidth="2"/>
      <rect x="55" y="35" width="310" height="180" rx="8" fill="#0f1117"/>
      {[0,1,2,3,4,5,6,7].map(i => (
        <rect key={i} x="70" y={50 + i * 19} width={[120,190,150,90,170,110,140,80][i]} height="8" rx="4"
          fill={["#818cf8","#67e8f9","#67e8f9","#86efac","#67e8f9","#c4b5fd","#67e8f9","#818cf8"][i]}
          opacity="0.85"/>
      ))}
      <rect x="70" y="202" width="8" height="14" rx="2" fill="#818cf8" opacity="0.9">
        <animate attributeName="opacity" values="0.9;0.2;0.9" dur="1.2s" repeatCount="indefinite"/>
      </rect>
      <rect x="190" y="230" width="40" height="14" rx="4" fill="#1a1f2e" stroke="#374151" strokeWidth="1.5"/>
      <rect x="160" y="244" width="100" height="8" rx="4" fill="#1a1f2e" stroke="#374151" strokeWidth="1.5"/>
      <circle cx="30" cy="180" r="24" fill="#2d2761" stroke="#818cf8" strokeWidth="2"/>
      <circle cx="30" cy="174" r="9" fill="#a78bfa"/>
      <path d="M14 198 Q30 188 46 198" fill="#a78bfa"/>
      <circle cx="390" cy="180" r="24" fill="#164e63" stroke="#67e8f9" strokeWidth="2"/>
      <circle cx="390" cy="174" r="9" fill="#67e8f9"/>
      <path d="M374 198 Q390 188 406 198" fill="#67e8f9"/>
      <line x1="54" y1="180" x2="100" y2="160" stroke="#818cf8" strokeWidth="1.5" strokeDasharray="5 3" opacity="0.6"/>
      <line x1="366" y1="180" x2="320" y2="160" stroke="#67e8f9" strokeWidth="1.5" strokeDasharray="5 3" opacity="0.6"/>
      <rect x="330" y="8" width="80" height="22" rx="11" fill="#14532d" stroke="#86efac" strokeWidth="1"/>
      <text x="370" y="23" textAnchor="middle" fill="white" fontSize="9" fontFamily="monospace">● LIVE</text>
      <rect x="30" y="8" width="90" height="22" rx="11" fill="#312e81" stroke="#818cf8" strokeWidth="1"/>
      <text x="75" y="23" textAnchor="middle" fill="white" fontSize="9" fontFamily="monospace">AI SAFETY ON</text>
    </svg>
  );
}

function PlaygroundIllustration() {
  return (
    <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
      <rect width="320" height="200" rx="0" fill="#0f1117"/>
      <rect x="0" y="0" width="320" height="28" fill="#1a1f2e"/>
      <rect x="10" y="6" width="60" height="16" rx="4" fill="#312e81"/>
      <rect x="78" y="6" width="60" height="16" rx="4" fill="#1e2335"/>
      <text x="40" y="18" textAnchor="middle" fill="white" fontSize="8" fontFamily="monospace">main.py</text>
      <text x="108" y="18" textAnchor="middle" fill="#6b7280" fontSize="8" fontFamily="monospace">utils.py</text>
      {[0,1,2,3,4,5,6,7,8].map(i => (
        <text key={i} x="22" y={46 + i*17} fill="#374151" fontSize="8" fontFamily="monospace" textAnchor="middle">{i+1}</text>
      ))}
      <rect x="36" y="38" width="100" height="8" rx="3" fill="#818cf8" opacity="0.9"/>
      <rect x="36" y="55" width="60" height="8" rx="3" fill="#67e8f9" opacity="0.9"/>
      <rect x="56" y="72" width="130" height="8" rx="3" fill="#67e8f9" opacity="0.9"/>
      <rect x="56" y="89" width="80" height="8" rx="3" fill="#86efac" opacity="0.9"/>
      <rect x="56" y="106" width="110" height="8" rx="3" fill="#67e8f9" opacity="0.9"/>
      <rect x="36" y="123" width="40" height="8" rx="3" fill="#818cf8" opacity="0.9"/>
      <rect x="0" y="155" width="320" height="45" fill="#060810"/>
      <rect x="0" y="155" width="320" height="1" fill="#4f46e5" opacity="0.4"/>
      <text x="12" y="168" fill="#818cf8" fontSize="8" fontFamily="monospace">OUTPUT</text>
      <text x="12" y="183" fill="#86efac" fontSize="9" fontFamily="monospace">55</text>
      <text x="30" y="183" fill="#4b5563" fontSize="9" fontFamily="monospace">Process exited with code 0</text>
      <rect x="270" y="158" width="40" height="18" rx="6" fill="#4f46e5"/>
      <text x="290" y="171" textAnchor="middle" fill="white" fontSize="8" fontFamily="monospace">▶ Run</text>
    </svg>
  );
}

function StepCard({ number, title, desc, icon: Icon, delay }) {
  const [ref, visible] = useInView();
  return (
    <div ref={ref} className={`cs-fadein ${visible ? "cs-fadein--in" : ""}`} style={{ transitionDelay: `${delay}ms` }}>
      <div className="relative flex flex-col items-center text-center p-6">
        <div className="relative mb-4">
          <div className="size-16 rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20 border border-primary/30 flex items-center justify-center shadow-lg">
            <Icon className="size-8 text-primary" />
          </div>
          <div className="absolute -top-2 -right-2 size-6 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white text-xs font-black shadow-lg">
            {number}
          </div>
        </div>
        <h3 className="font-bold text-lg mb-2">{title}</h3>
        <p className="text-base-content/60 text-sm leading-relaxed">{desc}</p>
      </div>
    </div>
  );
}

function FeatureCard({ icon: Icon, title, desc, badge, color, delay }) {
  const [ref, visible] = useInView();
  return (
    <div ref={ref} className={`cs-fadein ${visible ? "cs-fadein--in" : ""}`} style={{ transitionDelay: `${delay}ms` }}>
      <div className="card bg-base-100 border border-base-300 hover:border-primary/40 shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all duration-300 h-full">
        <div className="card-body p-6">
          <div className={`size-12 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center mb-4 shadow-md`}>
            <Icon className="size-6 text-white" />
          </div>
          {badge && <div className="badge badge-sm badge-outline text-xs mb-2">{badge}</div>}
          <h3 className="font-bold text-base mb-2">{title}</h3>
          <p className="text-base-content/60 text-sm leading-relaxed">{desc}</p>
        </div>
      </div>
    </div>
  );
}

function UseCaseCard({ icon: Icon, title, desc, examples, accent, delay }) {
  const [ref, visible] = useInView();
  return (
    <div ref={ref} className={`cs-fadein ${visible ? "cs-fadein--in" : ""}`} style={{ transitionDelay: `${delay}ms` }}>
      <div className={`card bg-base-100 border-2 ${accent} shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 h-full`}>
        <div className="card-body p-6">
          <Icon className="size-10 mb-3 text-primary" />
          <h3 className="font-bold text-lg mb-2">{title}</h3>
          <p className="text-base-content/60 text-sm mb-4 leading-relaxed">{desc}</p>
          <ul className="space-y-1.5">
            {examples.map(e => (
              <li key={e} className="flex items-center gap-2 text-sm text-base-content/70">
                <CheckIcon className="size-3.5 text-success shrink-0" />{e}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function HomePage() {
  const [heroRef, heroVisible] = useInView(0.1);
  const [problemRef, problemVisible] = useInView();
  const { activeTheme } = useTheme();

  return (
    <div className="bg-base-100 min-h-screen overflow-x-hidden">

      {/* NAV */}
      <nav className="bg-base-100/80 backdrop-blur-md border-b border-primary/20 sticky top-0 z-50 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link to="/" className="hover:scale-[1.02] transition-transform duration-200">
            <BrandLogo size={34} tone={activeTheme.logoTone} showTagline />
          </Link>
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-base-content/70">
            <a href="#features" className="hover:text-primary transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-primary transition-colors">How it Works</a>
            <a href="#use-cases" className="hover:text-primary transition-colors">Use Cases</a>
          </div>
          <div className="flex items-center gap-2">
            <ThemeSwitcher compact />
            <Link to="/sign-in" className="btn btn-ghost btn-sm border border-base-300">Sign In</Link>
            <Link to="/sign-up" className="group px-4 sm:px-5 py-2.5 bg-gradient-to-r from-primary to-secondary rounded-xl text-white font-semibold text-sm shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105 flex items-center gap-2">
              Sign Up
              <ArrowRightIcon className="size-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
        <div className="h-px bg-gradient-to-r from-primary/30 via-secondary/40 to-accent/30" />
      </nav>

      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-base-100 via-base-200 to-base-300 min-h-[90vh] flex items-center">
        <div className="absolute inset-0 cs-grid-bg opacity-30 pointer-events-none" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none cs-float" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-secondary/10 rounded-full blur-3xl pointer-events-none cs-float" style={{ animationDelay: "1.5s" }} />

        <div ref={heroRef} className={`max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 w-full cs-fadein ${heroVisible ? "cs-fadein--in" : ""}`}>
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <div className="space-y-6 sm:space-y-8">
              <div className="flex gap-2 flex-wrap">
                <div className="badge badge-primary badge-lg gap-1"><ZapIcon className="size-3" />Real-time Collaboration</div>
                <div className="badge badge-secondary badge-lg gap-1"><VideoIcon className="size-3" />HD Video + Code</div>
                <div className="badge badge-success badge-lg gap-1"><ShieldIcon className="size-3" />AI Safety</div>
              </div>

              <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black leading-tight">
                <span style={gradText}>codesuu</span>
                <br />
                <span className="text-base-content text-4xl sm:text-5xl">Code Together,</span>
                <br />
                <span className="text-base-content/70 text-3xl sm:text-4xl">Build Together.</span>
              </h1>

              <p className="text-lg sm:text-xl text-base-content/70 leading-relaxed max-w-xl">
                The all-in-one collaborative coding platform — secure video meetings, a shared code editor, 24+ compilers, and real-time AI safety monitoring. No tab-switching. Just code.
              </p>

              <div className="flex flex-wrap gap-2">
                {["HD Video Meetings","Live Playground","24 Languages","Host Controls","Code Import/Export","Real-time Chat","AI Moderation"].map((f) => (
                  <div key={f} className="badge badge-lg badge-outline gap-1 text-xs">
                    <CheckIcon className="size-3 text-success" />{f}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-4">
                <Link to="/sign-up" className="btn btn-primary btn-lg gap-2 shadow-lg hover:shadow-primary/30 hover:scale-105 transition-all">
                  Start Coding Now <ArrowRightIcon className="size-5" />
                </Link>
                <Link to="/sign-in" className="btn btn-outline btn-lg gap-2">
                  Sign In
                </Link>
                <a href="#how-it-works" className="btn btn-ghost btn-lg gap-2 border border-base-300">
                  <PlayCircleIcon className="size-5" /> How It Works
                </a>
              </div>

              <div className="stats stats-vertical sm:stats-horizontal bg-base-100/60 shadow border border-base-300 rounded-2xl">
                <div className="stat px-4 py-3"><div className="stat-value text-primary text-3xl">24</div><div className="stat-title text-xs">Languages</div></div>
                <div className="stat px-4 py-3"><div className="stat-value text-secondary text-3xl">HD</div><div className="stat-title text-xs">Video Quality</div></div>
                <div className="stat px-4 py-3"><div className="stat-value text-accent text-3xl">E2E</div><div className="stat-title text-xs">Encryption</div></div>
                <div className="stat px-4 py-3"><div className="stat-value text-success text-3xl">AI</div><div className="stat-title text-xs">Safety</div></div>
              </div>
            </div>

            {/* Right mockup */}
            <div className="space-y-4">
              <div className="card bg-base-100 shadow-2xl border-2 border-primary/20 p-5 sm:p-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-2xl pointer-events-none" />
                <div className="flex items-center gap-3 mb-4">
                  <div className="size-10 rounded-xl bg-gradient-to-br from-secondary to-primary flex items-center justify-center shadow-md">
                    <VideoIcon className="size-5 text-white" />
                  </div>
                  <div>
                    <p className="font-bold text-sm">Live Meeting Session</p>
                    <div className="flex items-center gap-1.5">
                      <div className="size-2 bg-success rounded-full animate-pulse" />
                      <span className="text-xs text-success">2 participants · AI Safety Active</span>
                    </div>
                  </div>
                  <div className="ml-auto badge badge-success badge-sm gap-1">
                    <WifiIcon className="size-3" /> Live
                  </div>
                </div>
                <div className="mockup-code text-xs rounded-xl overflow-hidden">
                  <pre data-prefix="1"><code className="text-success">def fibonacci(n):</code></pre>
                  <pre data-prefix="2"><code className="text-base-content/70">    if n {"<="} 1: return n</code></pre>
                  <pre data-prefix="3"><code className="text-base-content/70">    return fib(n-1) + fib(n-2)</code></pre>
                  <pre data-prefix="4"><code className="text-info">print(fibonacci(10))</code></pre>
                  <pre data-prefix="5"><code className="text-warning"># Output: 55</code></pre>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 items-center">
                  <button className="btn btn-primary btn-xs gap-1"><ZapIcon className="size-3" />Run</button>
                  <button className="btn btn-ghost btn-xs gap-1"><FlaskConicalIcon className="size-3" />Playground</button>
                  <button className="btn btn-ghost btn-xs gap-1"><ArrowLeftRightIcon className="size-3" />Transfer</button>
                  <div className="ml-auto flex items-center gap-1 text-xs text-success">
                    <ShieldIcon className="size-3" /> E2E Secured
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { icon: ArrowLeftRightIcon, title: "Code Transfer", desc: "Import/Export between sessions & playground", color: "text-accent" },
                  { icon: ShieldIcon, title: "AI Safety", desc: "Real-time content monitoring & detection", color: "text-warning" },
                  { icon: TerminalIcon, title: "Live Compiler", desc: "Run any of 24 languages instantly", color: "text-success" },
                  { icon: LockIcon, title: "Private Rooms", desc: "Password-protected with E2E encryption", color: "text-info" },
                ].map(({ icon: Icon, title, desc, color }) => (
                  <div key={title} className="card bg-base-100 border border-base-300 hover:border-primary/30 shadow p-3 transition-all duration-200 hover:-translate-y-0.5">
                    <Icon className={`size-5 ${color} mb-1.5`} />
                    <p className="font-bold text-sm">{title}</p>
                    <p className="text-xs text-base-content/60 leading-snug">{desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PROBLEM */}
      <section ref={problemRef} className="bg-[#161b27] py-16 sm:py-20 -mt-px">
        <div className={`max-w-7xl mx-auto px-4 sm:px-6 cs-fadein ${problemVisible ? "cs-fadein--in" : ""}`}>
          <div className="text-center mb-12">
            <div className="badge badge-error badge-lg mb-4 gap-1"><ZapIcon className="size-3" />The Problem</div>
            <h2 className="text-3xl sm:text-4xl font-black mb-4">
              Remote coding is <span className="text-error">broken</span>.
            </h2>
            <p className="text-lg text-base-content/60 max-w-2xl mx-auto">
              Technical interviews and pair programming sessions require juggling multiple tools — none designed to work together.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-14">
            {[
              { emoji: "🎥", title: "Video call in one tab", sub: "Zoom / Meet / Teams" },
              { emoji: "💻", title: "Code editor in another", sub: "CodeSandbox / Replit" },
              { emoji: "🔊", title: "Screen share lags", sub: "No real collaboration" },
              { emoji: "💬", title: "Chat in a third app", sub: "Discord / Slack" },
              { emoji: "🔐", title: "No access control", sub: "Anyone can join, edit" },
              { emoji: "⚠️", title: "No safety monitoring", sub: "Harassment goes unchecked" },
            ].map(({ emoji, title, sub }) => (
              <div key={title} className="flex items-center gap-3 bg-error/10 border border-error/20 rounded-xl p-4">
                <span className="text-2xl">{emoji}</span>
                <div>
                  <p className="font-semibold text-sm">{title}</p>
                  <p className="text-xs text-base-content/50">{sub}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="text-center">
            <div className="badge badge-success badge-lg mb-4 gap-1"><CheckIcon className="size-3" />The Solution</div>
            <h2 className="text-3xl sm:text-4xl font-black mb-4">
              <span style={gradText}>codesuu</span> — everything in one place.
            </h2>
            <p className="text-lg text-base-content/60 max-w-2xl mx-auto">
              One platform. HD video, live collaborative code editor, 24-language compiler, host controls, and AI-powered safety — all built to work together seamlessly.
            </p>
          </div>
        </div>
      </section>

      <WaveDivider flip color="#161b27" />

      {/* ABOUT */}
      <section className="bg-base-100 py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <div>
              <div className="badge badge-primary badge-lg mb-6 gap-1"><CodeIcon className="size-3" />About codesuu</div>
              <h2 className="text-3xl sm:text-4xl font-black mb-6 leading-tight">
                Built for developers who <span style={gradText}>collaborate</span>.
              </h2>
              <p className="text-base-content/70 leading-relaxed mb-6">
                codesuu is a real-time collaborative coding platform built for technical interviews, pair programming, and coding study sessions. It combines HD video conferencing with a fully-featured Monaco code editor and cloud compiler — all in a single, secure environment.
              </p>
              <p className="text-base-content/70 leading-relaxed mb-8">
                Unlike generic video tools bolted onto coding editors, codesuu is designed from the ground up so that video, code, and collaboration all work together — with host controls, waiting rooms, E2E encryption, and AI-powered content moderation baked in.
              </p>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: "Code execution engine", value: "OneCompiler API" },
                  { label: "Video & Chat", value: "Stream SDK" },
                  { label: "Authentication", value: "Clerk (secure)" },
                  { label: "Encryption", value: "End-to-End (E2E)" },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-base-200 rounded-xl p-4 border border-base-300">
                    <p className="text-xs text-base-content/50 mb-1">{label}</p>
                    <p className="font-bold text-sm text-primary">{value}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-secondary/10 rounded-3xl blur-xl" />
              <div className="relative bg-base-200 rounded-3xl p-6 border border-base-300 shadow-2xl">
                <CollabIllustration />
                <div className="grid grid-cols-3 gap-3 mt-6">
                  {[
                    { val: "24+", label: "Languages" },
                    { val: "HD", label: "Video Quality" },
                    { val: "E2E", label: "Encrypted" },
                  ].map(({ val, label }) => (
                    <div key={label} className="text-center bg-base-100 rounded-xl p-3 border border-base-300">
                      <div className="text-xl font-black text-primary">{val}</div>
                      <div className="text-xs text-base-content/50">{label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <WaveDivider color="#141922" />

      {/* FEATURES */}
      <section id="features" className="bg-[#141922] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12 sm:mb-16">
            <div className="badge badge-secondary badge-lg mb-4 gap-1"><LayersIcon className="size-3" />Features</div>
            <h2 className="text-3xl sm:text-4xl font-black mb-4">
              Everything in one <span className="text-secondary font-mono">Platform</span>
            </h2>
            <p className="text-lg text-base-content/60 max-w-2xl mx-auto">
              codesuu bundles everything you need for remote coding sessions into one polished, secure environment.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {[
              { icon: VideoIcon, title: "HD Video Meetings", desc: "Real-time coding sessions with HD video, spatial audio, real-time chat — powered by Stream Video SDK.", badge: "Stream SDK", color: "from-secondary to-purple-500", delay: 0 },
              { icon: CodeIcon, title: "Collaborative Code Editor", desc: "Monaco editor (same as VS Code) shared in real-time. Syntax highlighting, IntelliSense, multi-cursor support for 24 languages.", badge: "Monaco + Socket.io", color: "from-primary to-indigo-500", delay: 80 },
              { icon: TerminalIcon, title: "24-Language Compiler", desc: "Execute code instantly — JS, Python, Java, C++, Rust, Go, Ruby, Kotlin, Swift, and 15 more. No setup, no installs.", badge: "OneCompiler", color: "from-success to-teal-500", delay: 160 },
              { icon: ShieldIcon, title: "AI Content Moderation", desc: "Automatic threat keyword detection, real-time session monitoring, content flagging, and one-click reporting to our safety team.", badge: "Trust & Safety", color: "from-warning to-orange-500", delay: 0 },
              { icon: LockIcon, title: "E2E Encryption & Privacy", desc: "All sessions are end-to-end encrypted. Password-protected rooms, waiting rooms with host admit/deny, and geo-restrictions.", badge: "E2E Encrypted", color: "from-info to-cyan-500", delay: 80 },
              { icon: FlaskConicalIcon, title: "Free Playground", desc: "A distraction-free personal code sandbox with multi-tab editing, code history, themes, and instant export to any meeting session.", badge: "Always Free", color: "from-accent to-pink-500", delay: 160 },
              { icon: UserCheckIcon, title: "Host Controls", desc: "Lock the editor, restrict language selection, control run access, remove participants, and manage your session end-to-end.", badge: "Meeting Host", color: "from-purple-500 to-pink-500", delay: 0 },
              { icon: ArrowLeftRightIcon, title: "Code Transfer", desc: "Seamlessly move code between your personal playground and any meeting session. Import from playground, export from meetings.", badge: "Cross-session", color: "from-teal-500 to-cyan-500", delay: 80 },
              { icon: BrainCircuitIcon, title: "Admin Dashboard", desc: "Full-featured admin panel with live stats, activity logs, user management, threat intelligence, session monitoring, and CSV export.", badge: "Admin Only", color: "from-red-500 to-orange-500", delay: 160 },
            ].map((f) => <FeatureCard key={f.title} {...f} />)}
          </div>
        </div>
      </section>

      <WaveDivider flip color="#141922" />

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="bg-base-100 py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12 sm:mb-16">
            <div className="badge badge-accent badge-lg mb-4 gap-1"><RocketIcon className="size-3" />How It Works</div>
            <h2 className="text-3xl sm:text-4xl font-black mb-4">
              Up and running in <span className="text-accent">3 steps</span>
            </h2>
            <p className="text-lg text-base-content/60 max-w-2xl mx-auto">
              No installs, no plugins, no configuration. Just sign in and start collaborating.
            </p>
          </div>

          <div className="relative">
            <div className="hidden lg:block absolute top-12 left-[calc(16.67%+2rem)] right-[calc(16.67%+2rem)] h-0.5 bg-gradient-to-r from-primary via-secondary to-accent opacity-30" />
            <div className="grid sm:grid-cols-3 gap-6 sm:gap-8">
              {[
                { number: 1, icon: UserCheckIcon, title: "Sign In", desc: "Create your free codesuu account in seconds using email or social login. No credit card needed.", delay: 0 },
                { number: 2, icon: VideoIcon, title: "Create or Join a Session", desc: "Start a new meeting room or join an existing one with a room code. Set a password or keep it public.", delay: 150 },
                { number: 3, icon: CodeIcon, title: "Code Together", desc: "Share the Monaco editor live, run code in 24 languages, communicate via video + chat, and export to your playground when done.", delay: 300 },
              ].map(s => <StepCard key={s.number} {...s} />)}
            </div>
          </div>

          <div className="mt-16 grid lg:grid-cols-2 gap-10 items-center">
            <div>
              <h3 className="text-2xl sm:text-3xl font-black mb-4">The Playground: your personal coding sandbox</h3>
              <p className="text-base-content/60 leading-relaxed mb-6">
                The Playground is always available, even outside of meetings. Write, experiment, and test code in any of the 24 supported languages. Multi-tab editing, code history, multiple themes, and instant export to any session mean your work is never siloed.
              </p>
              <ul className="space-y-3">
                {[
                  "Monaco editor with full IntelliSense and syntax highlighting",
                  "Multi-tab editing — manage multiple files simultaneously",
                  "Code history — auto-saved snippets per language",
                  "Dark/light themes and font customization",
                  "Export code directly into any meeting session",
                ].map(item => (
                  <li key={item} className="flex items-start gap-2 text-sm text-base-content/70">
                    <CheckIcon className="size-4 text-success shrink-0 mt-0.5" />{item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-accent/10 rounded-2xl blur-xl" />
              <div className="relative rounded-2xl overflow-hidden border-2 border-primary/20 shadow-2xl bg-[#0f1117]">
                <div className="bg-[#1a1f2e] px-4 py-2 flex items-center gap-2 border-b border-base-300">
                  <div className="size-3 rounded-full bg-error opacity-80" />
                  <div className="size-3 rounded-full bg-warning opacity-80" />
                  <div className="size-3 rounded-full bg-success opacity-80" />
                  <span className="ml-2 text-xs text-base-content/40 font-mono">codesuu / playground</span>
                </div>
                <PlaygroundIllustration />
              </div>
            </div>
          </div>
        </div>
      </section>

      <WaveDivider color="#13171f" />

      {/* USE CASES */}
      <section id="use-cases" className="bg-[#13171f] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12 sm:mb-16">
            <div className="badge badge-primary badge-lg mb-4 gap-1"><UsersIcon className="size-3" />Who It's For</div>
            <h2 className="text-3xl sm:text-4xl font-black mb-4">
              Built for everyone who codes <span style={gradText}>together</span>
            </h2>
            <p className="text-lg text-base-content/60 max-w-2xl mx-auto">
              Whether you're hiring, learning, teaching, or building — codesuu has you covered.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {[
              { icon: BriefcaseIcon, title: "Technical Interviewers", accent: "border-primary/40", desc: "Run live coding interviews with full visibility — see candidates code in real-time, ask questions, and evaluate efficiently.", examples: ["Live coding rounds","Whiteboard problems","Code review sessions","Multi-round loops"], delay: 0 },
              { icon: GraduationCapIcon, title: "Students & Learners", accent: "border-secondary/40", desc: "Study together, solve LeetCode/HackerRank problems as a pair, and get live feedback from peers or mentors.", examples: ["Pair programming study","Problem-solving sessions","Bootcamp group work","Algorithm practice"], delay: 100 },
              { icon: UsersIcon, title: "Mentors & Teachers", accent: "border-accent/40", desc: "Teach coding concepts live with a shared editor, run examples instantly, and maintain a safe, moderated classroom.", examples: ["Live coding demos","Code review lessons","Workshop delivery","Classroom sessions"], delay: 200 },
              { icon: RocketIcon, title: "Dev Teams", accent: "border-success/40", desc: "Remote pair programming, code reviews, and design sessions — all without switching between Zoom and your editor.", examples: ["Pair programming","Remote code review","Sprint planning code","Onboarding sessions"], delay: 300 },
            ].map(u => <UseCaseCard key={u.title} {...u} />)}
          </div>
        </div>
      </section>

      <WaveDivider flip color="#13171f" />

      {/* SECURITY */}
      <section className="bg-base-100 py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="badge badge-warning badge-lg mb-6 gap-1"><ShieldIcon className="size-3" />Trust & Safety</div>
              <h2 className="text-3xl sm:text-4xl font-black mb-6 leading-tight">
                Safety isn't an afterthought —<br />
                <span className="text-warning">it's built in.</span>
              </h2>
              <p className="text-base-content/70 leading-relaxed mb-8">
                codesuu includes a comprehensive Trust & Safety system designed to make collaborative coding environments safe for everyone. From automatic threat detection to session reporting, we've built multiple layers of protection.
              </p>
              <div className="space-y-4">
                {[
                  { icon: BrainCircuitIcon, title: "AI Content Analysis", desc: "Real-time keyword and pattern detection across chat and code." },
                  { icon: ShieldIcon, title: "E2E Encryption", desc: "All session data is encrypted end-to-end by default." },
                  { icon: LockIcon, title: "Host Controls", desc: "Lock editor, kick participants, and restrict all access as host." },
                  { icon: UserCheckIcon, title: "Waiting Room", desc: "Review and admit/deny participants before they enter your session." },
                  { icon: MonitorIcon, title: "Admin Monitoring", desc: "Full activity logs, threat intelligence, and session oversight." },
                ].map(({ icon: Icon, title, desc }) => (
                  <div key={title} className="flex items-start gap-3 p-4 bg-warning/5 border border-warning/20 rounded-xl">
                    <Icon className="size-5 text-warning shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-sm">{title}</p>
                      <p className="text-xs text-base-content/60 mt-0.5">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative">
              <div className="absolute inset-0 bg-warning/5 rounded-3xl blur-2xl" />
              <div className="relative space-y-3">
                <div className="card bg-base-200 border border-warning/20 p-5 shadow-xl">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="size-8 rounded-lg bg-warning/20 flex items-center justify-center">
                      <ShieldIcon className="size-4 text-warning" />
                    </div>
                    <div>
                      <p className="font-bold text-sm">AI Safety Monitor</p>
                      <p className="text-xs text-success flex items-center gap-1">
                        <span className="size-1.5 bg-success rounded-full inline-block animate-pulse" /> Active
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {[
                      { label: "Threats detected", val: "0", color: "text-success" },
                      { label: "Content scans/min", val: "12", color: "text-info" },
                      { label: "Session encrypted", val: "✓ E2E", color: "text-success" },
                    ].map(({ label, val, color }) => (
                      <div key={label} className="flex justify-between items-center text-sm">
                        <span className="text-base-content/60">{label}</span>
                        <span className={`font-mono font-bold ${color}`}>{val}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="card bg-base-200 border border-success/20 p-4 shadow text-center">
                    <LockIcon className="size-8 text-success mx-auto mb-2" />
                    <p className="font-bold text-sm">Password Protected</p>
                    <p className="text-xs text-base-content/50 mt-1">Secure your room</p>
                  </div>
                  <div className="card bg-base-200 border border-info/20 p-4 shadow text-center">
                    <UserCheckIcon className="size-8 text-info mx-auto mb-2" />
                    <p className="font-bold text-sm">Waiting Room</p>
                    <p className="text-xs text-base-content/50 mt-1">Approve every guest</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <WaveDivider color="#10141c" />

      {/* CTA */}
      <section className="bg-[#10141c] py-20 sm:py-28 relative overflow-hidden">
        <div className="absolute inset-0 cs-grid-bg opacity-20 pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <div className="badge badge-primary badge-lg mb-6 gap-1"><RocketIcon className="size-3" />Get Started</div>
          <h2 className="text-4xl sm:text-5xl font-black mb-6 leading-tight">
            Ready to code<br /><span style={gradText}>together</span>?
          </h2>
          <p className="text-lg sm:text-xl text-base-content/60 mb-10 max-w-xl mx-auto">
            Join codesuu and start collaborating securely in real-time. Free forever for personal use.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/sign-up" className="btn btn-primary btn-lg text-base px-10 gap-2 shadow-xl hover:shadow-primary/30 hover:scale-105 transition-all">
              Get Started Free <ArrowRightIcon className="size-5" />
            </Link>
            <Link to="/sign-in" className="btn btn-outline btn-lg text-base px-8">
              Sign In
            </Link>
            <a href="#features" className="btn btn-ghost btn-lg border border-base-300 text-base px-8 gap-2">
              <LayersIcon className="size-5" /> Explore Features
            </a>
          </div>
          <div className="mt-10 flex flex-wrap gap-4 justify-center text-sm text-base-content/50">
            {["No credit card required","Free forever plan","E2E encrypted","24+ languages"].map(t => (
              <div key={t} className="flex items-center gap-1.5">
                <CheckIcon className="size-3.5 text-success" />{t}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#0c1018] border-t border-base-300 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link to="/" className="hover:opacity-80 transition-opacity">
              <BrandLogo size={28} tone="light" />
            </Link>
            <div className="flex gap-6 text-sm text-base-content/50">
              <a href="#features" className="hover:text-primary transition-colors">Features</a>
              <a href="#how-it-works" className="hover:text-primary transition-colors">How it Works</a>
              <a href="#use-cases" className="hover:text-primary transition-colors">Use Cases</a>
            </div>
            <p className="text-xs text-base-content/30">© 2026 codesuu. Built for developers.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default HomePage;
