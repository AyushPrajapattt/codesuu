import { useEffect } from "react";
import { SignIn, SignUp, useUser } from "@clerk/clerk-react";
import { Navigate, Route, Routes } from "react-router";
import { Toaster } from "react-hot-toast";
import { useCurrentUser } from "./hooks/useCurrentUser";
import { LogoMark } from "./components/BrandLogo";

import HomePage       from "./pages/HomePage";
import DashboardPage  from "./pages/DashboardPage";
import PlaygroundPage from "./pages/PlaygroundPage";
import MeetingsPage   from "./pages/MeetingsPage";
import SessionPage    from "./pages/SessionPage";
import AdminDashboard from "./pages/AdminDashboard";

function LoadingScreen({ message = "Loading codesuu..." }) {
  return (
    <div style={{ minHeight: "100vh", background: "#0d1117", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "1.5rem", fontFamily: "var(--font-sans)" }}>
      <div style={{ position: "relative", width: 88, height: 88, display: "grid", placeItems: "center" }}>
        <div style={{ position: "absolute", inset: 8, borderRadius: "999px", background: "conic-gradient(from 180deg, rgba(24,62,116,0), rgba(73,195,157,0.38), rgba(24,62,116,0))", filter: "blur(12px)", animation: "codesuu-orbit 2.2s linear infinite" }} />
        <div style={{ position: "absolute", inset: 0, borderRadius: "999px", background: "radial-gradient(circle, rgba(68,196,159,0.18) 0%, rgba(13,17,23,0) 68%)", animation: "codesuu-breathe 2.8s ease-in-out infinite" }} />
        <div style={{ position: "relative", filter: "drop-shadow(0 12px 28px rgba(68,196,159,0.18))" }}>
          <LogoMark size={72} />
        </div>
      </div>
      <style>{`
        @keyframes codesuu-orbit { to { transform: rotate(360deg); } }
        @keyframes codesuu-breathe {
          0%, 100% { opacity: 0.55; transform: scale(0.96); }
          50% { opacity: 1; transform: scale(1.06); }
        }
      `}</style>
      <div style={{ textAlign: "center" }}>
        <div style={{ color: "#f6fbff", fontSize: "1.2rem", fontWeight: 800, marginBottom: 6, letterSpacing: "-0.06em" }}>codesuu</div>
        <div style={{ color: "rgba(205,224,238,0.72)", fontSize: "0.7rem", fontWeight: 700, letterSpacing: "0.22em", marginBottom: 10 }}>REAL-TIME CODE COLLABORATION</div>
        <div style={{ color: "#8b949e", fontSize: "0.8rem", fontWeight: 400 }}>{message}</div>
      </div>
    </div>
  );
}

function DashboardRedirect() {
  const { isAdmin, loading } = useCurrentUser();
  if (loading) return <LoadingScreen message="Checking permissions..." />;
  return <Navigate to={isAdmin ? "/admin" : "/dashboard"} replace />;
}

function AdminSetupScreen({ clerkId }) {
  const envLine = "ADMIN_CLERK_IDS=" + (clerkId || "your_clerk_id_here");

  const copyText = (text, btnId) => {
    navigator.clipboard.writeText(text).then(() => {
      const el = document.getElementById(btnId);
      if (el) { el.textContent = "✓ Copied!"; setTimeout(() => { el.textContent = "Copy"; }, 2000); }
    });
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0d1117", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', system-ui, sans-serif", padding: 24 }}>
      <div style={{ background: "#161b22", border: "1px solid #30363d", borderRadius: 16, padding: 40, maxWidth: 560, width: "100%", boxShadow: "0 8px 40px rgba(0,0,0,0.5)" }}>

        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: "#58a6ff20", border: "1px solid #58a6ff40", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, flexShrink: 0 }}>🛡️</div>
          <div>
            <h1 style={{ color: "#e6edf3", fontSize: 20, fontWeight: 800, margin: 0 }}>Admin Access Required</h1>
            <p style={{ color: "#8b949e", fontSize: 13, margin: "4px 0 0" }}>Your Clerk ID is not in ADMIN_CLERK_IDS — follow these steps</p>
          </div>
        </div>

        <div style={{ background: "#0d1117", border: "1px solid #388bfd50", borderRadius: 10, padding: 16, marginBottom: 12 }}>
          <p style={{ color: "#58a6ff", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 10px", fontWeight: 700 }}>Step 1 — Your Clerk ID</p>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <code style={{ flex: 1, background: "#161b22", color: "#79c0ff", padding: "10px 14px", borderRadius: 8, border: "1px solid #30363d", fontSize: 13, wordBreak: "break-all", userSelect: "all" }}>
              {clerkId || "Not available — make sure you are signed in"}
            </code>
            {clerkId && (
              <button id="btn-clerkid" onClick={() => copyText(clerkId, "btn-clerkid")}
                style={{ padding: "10px 16px", background: "#388bfd", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}>
                Copy
              </button>
            )}
          </div>
        </div>

        <div style={{ background: "#0d1117", border: "1px solid #3fb95050", borderRadius: 10, padding: 16, marginBottom: 12 }}>
          <p style={{ color: "#3fb950", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 10px", fontWeight: 700 }}>
            Step 2 — Add to <span style={{ color: "#d29922" }}>backend/.env</span>
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <code style={{ flex: 1, background: "#161b22", color: "#3fb950", padding: "10px 14px", borderRadius: 8, border: "1px solid #30363d", fontSize: 13, wordBreak: "break-all", userSelect: "all" }}>
              {envLine}
            </code>
            <button id="btn-env" onClick={() => copyText(envLine, "btn-env")}
              style={{ padding: "10px 16px", background: "#238636", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}>
              Copy
            </button>
          </div>
          <p style={{ color: "#8b949e", fontSize: 12, margin: "10px 0 0" }}>
            Multiple admins: separate with commas — <code style={{ color: "#8b949e" }}>id1,id2,id3</code>
          </p>
        </div>

        <div style={{ background: "#0d1117", border: "1px solid #30363d", borderRadius: 10, padding: 16, marginBottom: 24 }}>
          <p style={{ color: "#8b949e", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 10px", fontWeight: 700 }}>Step 3 — Restart the backend, then refresh</p>
          <button onClick={() => window.location.reload()}
            style={{ width: "100%", padding: "11px 20px", background: "#58a6ff", color: "#0d1117", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14, fontWeight: 700 }}>
            ↺  Refresh to Enter Admin Panel
          </button>
        </div>

        <div style={{ textAlign: "center" }}>
          <a href="/dashboard" style={{ color: "#8b949e", fontSize: 13, textDecoration: "none" }}>← Back to Dashboard</a>
        </div>
      </div>
    </div>
  );
}

function AdminRoute({ children }) {
  const { isAdmin, isBanned, banReason, loading } = useCurrentUser();
  const { user: clerkUser } = useUser();

  if (loading) return <LoadingScreen message="Verifying admin access..." />;
  if (isBanned) return <SuspendedAccountScreen reason={banReason} />;
  if (!isAdmin) return <AdminSetupScreen clerkId={clerkUser?.id || ""} />;
  return children;
}

function SuspendedAccountScreen({ reason }) {
  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(180deg, #0d1117 0%, #111827 100%)", display: "grid", placeItems: "center", padding: "2rem 1rem" }}>
      <div style={{ width: "100%", maxWidth: 520, background: "#161b22", border: "1px solid #30363d", borderRadius: 16, padding: 28, textAlign: "center" }}>
        <div style={{ color: "#ff7b72", fontSize: "1.35rem", fontWeight: 800, marginBottom: 8 }}>Account Suspended</div>
        <div style={{ background: "#0d1117", border: "1px solid #3d2d2c", borderRadius: 12, padding: "14px 16px", marginBottom: 12, textAlign: "left" }}>
          <div style={{ color: "#f2cc60", fontSize: "0.75rem", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6, fontWeight: 700 }}>
            Suspension Reason
          </div>
          <div style={{ color: "#ffd8d5", fontSize: "0.95rem", lineHeight: 1.5 }}>
            {reason || "No reason provided by admin."}
          </div>
        </div>
        <p style={{ color: "#c9d1d9", fontSize: "0.95rem", lineHeight: 1.6, margin: 0 }}>
          Your account is currently suspended and cannot access Codesuu features.
          Contact support or an administrator if you think this is a mistake.
        </p>
      </div>
    </div>
  );
}

function UserRoute({ children }) {
  const { loading, isBanned, banReason } = useCurrentUser();

  if (loading) return <LoadingScreen message="Validating account access..." />;
  if (isBanned) return <SuspendedAccountScreen reason={banReason} />;
  return children;
}

function AuthPageLayout({ title, subtitle, children }) {
  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(180deg, #0d1117 0%, #111827 100%)", display: "grid", placeItems: "center", padding: "2rem 1rem" }}>
      <div style={{ width: "100%", maxWidth: 420 }}>
        <div style={{ textAlign: "center", marginBottom: "1.25rem" }}>
          <div style={{ display: "inline-flex", marginBottom: 10 }}>
            <LogoMark size={46} />
          </div>
          <h1 style={{ color: "#f6fbff", fontSize: "1.5rem", fontWeight: 800, letterSpacing: "-0.03em", margin: 0 }}>{title}</h1>
          <p style={{ color: "#9da9b8", fontSize: "0.92rem", marginTop: 8 }}>{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

function SignInPage() {
  return (
    <AuthPageLayout
      title="Welcome back"
      subtitle="Sign in to access your dashboard, meetings, and playground."
    >
      <SignIn
        routing="path"
        path="/sign-in"
        signUpUrl="/sign-up"
        forceRedirectUrl="/dashboard"
      />
    </AuthPageLayout>
  );
}

function SignUpPage() {
  return (
    <AuthPageLayout
      title="Create your account"
      subtitle="Start coding with your team in secure real-time sessions."
    >
      <SignUp
        routing="path"
        path="/sign-up"
        signInUrl="/sign-in"
        forceRedirectUrl="/dashboard"
      />
    </AuthPageLayout>
  );
}

function App() {
  const { isSignedIn, isLoaded } = useUser();
  if (!isLoaded) return <LoadingScreen />;

  return (
    <>
      <Routes>
        <Route path="/"           element={!isSignedIn ? <HomePage /> : <DashboardRedirect />} />
        <Route path="/home"       element={isSignedIn ? <DashboardRedirect /> : <Navigate to="/" />} />
        <Route path="/sign-in"    element={isSignedIn ? <DashboardRedirect /> : <SignInPage />} />
        <Route path="/sign-up"    element={isSignedIn ? <DashboardRedirect /> : <SignUpPage />} />
        <Route path="/dashboard"  element={isSignedIn ? <UserRoute><DashboardPage /></UserRoute> : <Navigate to="/" />} />
        <Route path="/admin"      element={isSignedIn ? <AdminRoute><AdminDashboard /></AdminRoute> : <Navigate to="/" />} />
        <Route path="/playground" element={isSignedIn ? <PlaygroundPage /> : <Navigate to="/" />} />
        <Route path="/meetings"   element={isSignedIn ? <MeetingsPage /> : <Navigate to="/" />} />
        <Route path="/session/:id" element={isSignedIn ? <SessionPage /> : <Navigate to="/" />} />
        <Route path="/problems"    element={<Navigate to="/playground" />} />
        <Route path="/problem/:id" element={<Navigate to="/playground" />} />
        <Route path="*"            element={<Navigate to="/" />} />
      </Routes>

      <Toaster
        position="bottom-right"
        toastOptions={{
          duration: 3000,
          style: {
            background: "oklch(var(--b1))",
            color: "oklch(var(--bc))",
            border: "1px solid oklch(var(--b3))",
            fontFamily: "var(--font-sans)",
            fontSize: "0.875rem",
            borderRadius: "14px",
            boxShadow: "0 14px 36px rgba(15, 23, 42, 0.16)",
          },
          success: { iconTheme: { primary: "oklch(var(--su))", secondary: "oklch(var(--b1))" } },
          error:   { iconTheme: { primary: "oklch(var(--er))", secondary: "oklch(var(--b1))" } },
        }}
      />
    </>
  );
}

export default App;
