import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { ClerkProvider } from "@clerk/clerk-react";
import { BrowserRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, getStoredTheme, syncThemeWithDocument } from "./hooks/useTheme";

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const API_URL = import.meta.env.VITE_API_URL;
const initialTheme = getStoredTheme();
const missingClerkKey = !PUBLISHABLE_KEY || PUBLISHABLE_KEY === "pk_test_your_clerk_publishable_key_here";
const missingProdApiUrl = import.meta.env.PROD && !API_URL;
const invalidProdApiUrl = import.meta.env.PROD && API_URL && !API_URL.startsWith("/") && !/^https?:\/\//i.test(API_URL);

syncThemeWithDocument(initialTheme);

if (missingClerkKey || missingProdApiUrl || invalidProdApiUrl) {
  // Render a helpful setup screen instead of crashing
  document.getElementById("root").innerHTML = `
    <div style="
      min-height: 100vh; background: #0d1117; color: #e6edf3;
      display: flex; align-items: center; justify-content: center;
      font-family: 'Inter', system-ui, sans-serif; padding: 2rem;
    ">
      <div style="max-width: 600px; width: 100%;">
        <div style="color: #f44747; font-size: 1.4rem; font-weight: bold; margin-bottom: 1rem;">
          ⚠️ Missing API Keys — Setup Required
        </div>
        <div style="color: #9aa0a6; margin-bottom: 1.5rem;">
          The app can't start because required environment variables are missing from your <code style="color:#4ec9b0">.env</code> file.
          ${invalidProdApiUrl ? '<br/><br/><strong style="color:#f44747">VITE_API_URL is invalid. Add protocol, e.g. https://your-backend.vercel.app/api</strong>' : ''}
        </div>
        <div style="background:#252526; border:1px solid #3c3c3c; border-radius:8px; padding:1.5rem; margin-bottom:1.5rem;">
          <div style="color:#cca700; font-weight:bold; margin-bottom:1rem;">📋 Required: frontend/.env</div>
          <div style="font-size:0.85rem; line-height:2;">
            <div><span style="color:#858585"># 1.</span> <a href="https://clerk.com" target="_blank" style="color:#1a73e8">clerk.com</a> → Dashboard → API Keys</div>
            <code style="color:#4ec9b0">VITE_CLERK_PUBLISHABLE_KEY=pk_test_YOUR_REAL_KEY</code>
            <br/><br/>
            <div><span style="color:#858585"># 2.</span> <a href="https://getstream.io" target="_blank" style="color:#1a73e8">getstream.io</a> → Dashboard → App → API Keys</div>
            <code style="color:#4ec9b0">VITE_STREAM_API_KEY=YOUR_STREAM_KEY</code>
            <br/><br/>
            <div><span style="color:#858585"># 3.</span> Your backend URL${import.meta.env.PROD ? " (required in production)" : ""}</div>
            <code style="color:#4ec9b0">VITE_API_URL=https://your-backend.vercel.app/api</code>
          </div>
        </div>
        <div style="background:#252526; border:1px solid #3c3c3c; border-radius:8px; padding:1.5rem;">
          <div style="color:#cca700; font-weight:bold; margin-bottom:0.75rem;">📋 Required: backend/.env</div>
          <div style="font-size:0.85rem; line-height:2;">
            <code style="color:#4ec9b0">CLERK_SECRET_KEY=sk_test_YOUR_KEY</code><br/>
            <code style="color:#4ec9b0">STREAM_API_KEY=YOUR_KEY</code><br/>
            <code style="color:#4ec9b0">STREAM_API_SECRET=YOUR_SECRET</code><br/>
            <code style="color:#4ec9b0">DB_URL=mongodb+srv://...</code>
          </div>
        </div>
        <div style="margin-top:1.5rem; color:#858585; font-size:0.85rem;">
          After filling in your keys, restart the dev server: <code style="color:#4ec9b0">npm run dev</code>
        </div>
      </div>
    </div>
  `;
} else {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: 1, staleTime: 30000 },
    },
  });

  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <ThemeProvider initialTheme={initialTheme}>
        <BrowserRouter>
          <QueryClientProvider client={queryClient}>
            <ClerkProvider publishableKey={PUBLISHABLE_KEY}>
              <App />
            </ClerkProvider>
          </QueryClientProvider>
        </BrowserRouter>
      </ThemeProvider>
    </StrictMode>
  );
}
