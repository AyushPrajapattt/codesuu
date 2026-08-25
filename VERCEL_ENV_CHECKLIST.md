# Vercel Environment Checklist

Use this checklist when deploying codesuu as two Vercel projects:
- Backend project: deploy from backend
- Frontend project: deploy from frontend

Set environment variables in Vercel Project Settings -> Environment Variables.
After changing any variable, redeploy the project.

## 1) Backend project variables

### Required (deployment blockers)
- DB_URL
  - Example: mongodb+srv://<user>:<password>@<cluster>/<db>
  - Why: Backend returns database unavailable if missing.

- CLERK_SECRET_KEY
  - Example: sk_live_...
  - Why: Required by auth middleware.

- CLIENT_URL
  - Example: https://<frontend-domain>.vercel.app
  - Multi-origin example: https://<frontend-domain>.vercel.app,https://<frontend-preview-domain>.vercel.app
  - Why: Controls CORS allowlist.

### Recommended
- ADMIN_CLERK_IDS
  - Example: user_abc123,user_def456
  - Why: Enables admin role assignment.

### Optional feature flags (feature-specific)
- STREAM_API_KEY
- STREAM_API_SECRET
  - Why: Required for video and chat features.

- ONECOMPILER_API_KEY
  - Why: Required for code execution API.

- ANTHROPIC_API_KEY
  - Why: Enables AI moderation analysis.

- BLOCKED_COUNTRIES
  - Example: RU,IR,KP
  - Why: Adds custom geo blocks on top of defaults.

### Do not set manually
- VERCEL
  - Vercel sets this automatically.

## 2) Frontend project variables

### Required (deployment blockers)
- VITE_CLERK_PUBLISHABLE_KEY
  - Example: pk_live_...
  - Why: App bootstrap requires this key.

- VITE_API_URL
  - Example: https://<backend-domain>.vercel.app/api
  - Important: Include /api suffix.
  - Why: Production frontend now requires this and uses it for REST + socket origin derivation.

### Optional feature flags (feature-specific)
- VITE_STREAM_API_KEY
  - Why: Enables Stream video/chat client initialization.

## 3) Vercel environment scope

Set each variable for:
- Production
- Preview (if preview deployments should fully work)
- Development (optional, only if using Vercel dev flow)

## 4) Post-deploy verification

### Backend checks
- Open: https://<backend-domain>.vercel.app/health
  - Expect JSON with ok: true

- Socket init check:
  - Open: https://<backend-domain>.vercel.app/api/collab/socket-init
  - Expect JSON with ok: true

### Frontend checks
- Open frontend URL and confirm no "Missing API Keys" setup screen appears.
- Login via Clerk.
- Create or join a session.
- Run a code execution test (if ONECOMPILER_API_KEY is set).
- Start a video/chat session (if Stream keys are set).

## 5) Troubleshooting quick map

- Frontend shows setup screen:
  - Missing VITE_CLERK_PUBLISHABLE_KEY or VITE_API_URL in frontend project.

- API calls fail with network error:
  - VITE_API_URL is wrong or backend project is down.

- 503 Database unavailable:
  - DB_URL missing/invalid or database access not allowed from Vercel.

- Video/chat unavailable:
  - STREAM_API_KEY / STREAM_API_SECRET (backend) or VITE_STREAM_API_KEY (frontend) missing.

- Code execution unavailable:
  - ONECOMPILER_API_KEY missing/invalid.

## 6) Security hygiene

- Do not commit secrets to git.
- Store all live secrets in Vercel env settings.
- If a key was exposed, rotate it at the provider dashboard and update Vercel.