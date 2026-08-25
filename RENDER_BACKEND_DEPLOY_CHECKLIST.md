# Render backend deploy checklist for codesuu

This guide is for deploying only the backend to Render and keeping the frontend on Vercel.

## 1) Create Render Web Service

1. Open Render dashboard and click New + -> Web Service.
2. Connect your GitHub repo.
3. Service type: Web Service (not Static Site).
4. Branch: main.
5. Root Directory: backend.
6. Runtime: Node.
7. Build Command: npm install.
8. Start Command: npm run start.
9. Health Check Path: /health.
10. Auto Deploy: On.

## 2) Add backend environment variables in Render

Set these in Render -> Service -> Environment.

Required:
- NODE_ENV = production
- DB_URL = mongodb+srv://...
- CLERK_SECRET_KEY = sk_live_...
- CLIENT_URL = https://your-frontend.vercel.app

Recommended:
- ADMIN_CLERK_IDS = user_xxx,user_yyy

Feature-based optional:
- STREAM_API_KEY = ...
- STREAM_API_SECRET = ...
- ONECOMPILER_API_KEY = ...
- ANTHROPIC_API_KEY = ...
- BLOCKED_COUNTRIES = RU,IR,KP

Notes:
- Do not set PORT manually unless needed. Render provides PORT automatically.
- If you use both production and preview frontend domains, set CLIENT_URL as comma-separated values.

Example:
- CLIENT_URL = https://your-frontend.vercel.app,https://your-preview.vercel.app

## 3) Update frontend env on Vercel

In Vercel project settings for frontend, set:
- VITE_API_URL = https://your-render-backend.onrender.com/api
- VITE_CLERK_PUBLISHABLE_KEY = pk_live_...
- VITE_STREAM_API_KEY = ... (if video/chat is used)

Redeploy frontend after changing vars.

## 4) Post-deploy verification

Backend checks:
1. Open https://your-render-backend.onrender.com/health
2. Expect JSON with ok: true
3. Open https://your-render-backend.onrender.com/api/collab/socket-init
4. Expect JSON with ok: true

Full app checks:
1. Open frontend and sign in.
2. Create or join a session.
3. Open same session in second browser/tab.
4. Confirm code updates sync in real time.
5. Test run-code action (if ONECOMPILER_API_KEY is set).
6. Test video/chat (if Stream keys are set).

## 5) Render-specific recommendations

1. Use a paid instance if you need stable real-time connections.
   - Free tier spin-down can interrupt socket sessions.
2. Keep a single backend instance for now.
   - This app stores room state in memory.
3. If you scale to multiple instances, add a shared Socket.IO adapter (Redis) and shared state storage.

## 6) Common issues and fixes

Issue: CORS blocked
- Fix CLIENT_URL to exactly match frontend domain(s).

Issue: Frontend cannot call backend
- Verify VITE_API_URL includes /api suffix.
- Redeploy frontend after env changes.

Issue: Database unavailable
- Check DB_URL and Mongo network access rules.

Issue: Video/chat unavailable
- Check STREAM_API_KEY and STREAM_API_SECRET on backend.
- Check VITE_STREAM_API_KEY on frontend.

Issue: Code execution unavailable
- Check ONECOMPILER_API_KEY.
