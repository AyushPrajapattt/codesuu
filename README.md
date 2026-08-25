# Codesuu

### Real-Time Collaborative Coding & Technical Interview Platform

[![Live Demo](https://img.shields.io/badge/Live-Demo-000000?style=for-the-badge)](https://codesuu.tech/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge\&logo=react\&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?style=for-the-badge\&logo=node.js\&logoColor=white)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-8-47A248?style=for-the-badge\&logo=mongodb\&logoColor=white)](https://www.mongodb.com/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?style=for-the-badge\&logo=socket.io\&logoColor=white)](https://socket.io/)

**Codesuu** is a full-stack platform for conducting collaborative coding sessions and technical interviews in real time. It combines a browser-based Monaco editor with synchronized multi-user editing, code execution, video meetings, real-time chat, authentication, session management, and administrative moderation tools.

**Live:** [codesuu.tech](https://codesuu.tech/)

---

## Overview

Traditional technical interviews often require several disconnected tools for video calls, coding, communication, and session management.

Codesuu brings these workflows into a single platform.

A host can create a coding session, invite participants, communicate through video and chat, collaboratively edit code, execute programs, and manage the session from one interface.

The system is built as a separate React frontend and Node.js backend with real-time communication handled through Socket.IO and Stream.

---

## Key Features

### Collaborative Coding

* Real-time multi-user code synchronization
* Monaco Editor integration
* Multi-file project workspace
* Create, rename, delete, and switch files
* Cursor/activity synchronization
* Host-controlled collaborative sessions
* Playground for independent coding
* Support for multiple programming languages

### Code Execution

* Execute code directly from the browser
* OneCompiler API integration
* Server-side execution requests
* Execution status and output handling
* Input/stdin support

### Real-Time Meetings

* Video and audio communication
* Real-time session chat
* Waiting room
* Host admission controls
* Participant management
* Session passwords
* Host controls for managing participants

### Authentication & Access Control

* Clerk authentication
* Protected backend routes
* Role-based administrative access
* OTP/CAPTCHA-related authentication flows
* Session-level access controls

### AI-Assisted Content Moderation

Codesuu includes an AI-assisted moderation pipeline for detecting potentially unsafe or inappropriate activity during sessions.

The system combines deterministic pre-filtering with AI analysis.

Current moderation flows include:

* Chat/message analysis
* Live video-frame analysis
* Speech-transcript analysis
* Threat classification
* Violation logging
* Admin moderation and reporting

The implementation uses Claude-based analysis where configured, while browser speech recognition is used for the current speech-to-text flow.

> AI moderation is designed as an additional safety layer and should not be treated as a perfect automated content-classification system.

### Administrative Dashboard

Administrators can monitor and manage platform activity, including:

* User management
* Role management
* Ban/unban controls
* Session termination
* Reports
* Activity logs
* Suspicious-activity monitoring
* Moderation information
* System health information

### Security

* Environment-based secret management
* Protected API routes
* Clerk authentication
* Admin authorization
* Rate limiting
* Geographic restrictions
* Activity/threat logging
* Session access controls
* End-to-end encryption implementation for supported communication flows

---

## Architecture

```text
                         ┌─────────────────────────┐
                         │       React Client      │
                         │                         │
                         │  Monaco Editor          │
                         │  Session UI             │
                         │  Video / Chat           │
                         │  Authentication         │
                         └────────────┬────────────┘
                                      │
                         HTTP / WebSocket / SDKs
                                      │
                ┌─────────────────────┴─────────────────────┐
                │                                           │
        ┌───────▼────────┐                         ┌────────▼────────┐
        │  Express API   │                         │    Socket.IO    │
        │                │                         │                 │
        │ Authentication │                         │ Code sync       │
        │ Sessions       │                         │ File events     │
        │ Code execution │                         │ Cursor events   │
        │ Moderation     │                         │ Presence        │
        └───────┬────────┘                         └─────────────────┘
                │
        ┌───────┴─────────────────────────────────────────────┐
        │                                                     │
 ┌──────▼──────┐   ┌──────────────┐   ┌────────────────────┐ │
 │   MongoDB   │   │    Clerk     │   │      Stream        │ │
 │             │   │              │   │                    │ │
 │ Users/data  │   │ Auth         │   │ Video + Chat       │ │
 └─────────────┘   └──────────────┘   └────────────────────┘ │
                                                              │
                         ┌────────────────────┐               │
                         │    OneCompiler     │               │
                         │   Code Execution   │               │
                         └────────────────────┘               │
                                                              │
                         ┌────────────────────┐               │
                         │   Claude / AI      │               │
                         │   Moderation       │               │
                         └────────────────────┘
```

---

## Real-Time Collaboration

Collaborative editing is handled through Socket.IO events.

Examples include:

```text
collab:join
collab:code
collab:file_create
collab:file_rename
collab:file_delete
collab:file_switch
collab:cursor
collab:host_controls
collab:leave
```

This allows multiple participants to work within the same coding session while receiving updates without continuously polling the backend.

---

## AI Moderation Flow

```text
Chat / Video / Speech
        │
        ▼
Content Capture
        │
        ▼
Deterministic Pre-filtering
        │
        ▼
Backend Moderation Service
        │
        ▼
Claude Analysis
        │
        ▼
Threat / Violation Classification
        │
        ▼
Logging + Admin Monitoring
```

The system is intentionally designed as a layered moderation architecture rather than relying entirely on a single AI model.

---

## Tech Stack

### Frontend

| Technology       | Purpose                 |
| ---------------- | ----------------------- |
| React            | User interface          |
| Vite             | Frontend build tooling  |
| Tailwind CSS     | Styling                 |
| Monaco Editor    | Browser code editor     |
| React Router     | Client-side routing     |
| React Query      | Server-state management |
| Axios            | API communication       |
| Socket.IO Client | Real-time communication |
| Stream Video     | Video meetings          |
| Stream Chat      | Real-time chat          |
| Clerk React      | Authentication          |

### Backend

| Technology      | Purpose                     |
| --------------- | --------------------------- |
| Node.js         | Runtime                     |
| Express         | REST API                    |
| MongoDB         | Persistent data storage     |
| Mongoose        | MongoDB ODM                 |
| Socket.IO       | Real-time collaboration     |
| Clerk           | Authentication and identity |
| Stream Node SDK | Video/chat integration      |
| OneCompiler API | Code execution              |
| Claude API      | AI-assisted moderation      |
| Svix            | Clerk webhook verification  |

---

## Project Structure

```text
codesuu/
│
├── backend/
│   ├── src/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── lib/
│   │   └── server.js
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── lib/
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
│
├── AI_CONTENT_SCANNING.md
├── CLERK_WEBHOOK_SETUP.md
├── RENDER_BACKEND_DEPLOY_CHECKLIST.md
├── VERCEL_ENV_CHECKLIST.md
├── .gitignore
├── package.json
└── README.md
```

---

## Getting Started

### Prerequisites

Make sure you have:

* Node.js 20+
* npm
* MongoDB
* A Clerk application
* Stream credentials for video/chat
* OneCompiler API credentials for code execution

AI moderation features additionally require the relevant AI API configuration.

### 1. Clone the repository

```bash
git clone https://github.com/AyushPrajapattt/codesuu.git
cd codesuu
```

### 2. Configure the backend

```bash
cp backend/.env.example backend/.env
```

Update the values in `backend/.env`.

### 3. Configure the frontend

```bash
cp frontend/.env.example frontend/.env
```

Update the frontend environment variables.

### 4. Install dependencies

```bash
npm install --prefix backend
npm install --prefix frontend
```

### 5. Start the backend

```bash
npm run dev --prefix backend
```

### 6. Start the frontend

In another terminal:

```bash
npm run dev --prefix frontend
```

The frontend will normally be available at:

```text
http://localhost:5173
```

---

## Environment Variables

### Backend

See:

```text
backend/.env.example
```

The backend uses environment variables for:

* MongoDB connection
* Clerk authentication
* Stream credentials
* OneCompiler
* AI moderation
* CORS/client configuration
* Administrative configuration

### Frontend

See:

```text
frontend/.env.example
```

Frontend variables include:

```text
VITE_API_URL
VITE_CLERK_PUBLISHABLE_KEY
VITE_STREAM_API_KEY
```

> Never commit real `.env` files, API secrets, private keys, or production credentials.

---

## Deployment

Codesuu can be deployed as separate frontend and backend services.

### Frontend

The React/Vite frontend can be deployed to Vercel.

### Backend

The Node.js backend can be deployed to Render or another Node-compatible hosting provider.

Deployment-specific documentation is available in:

* `RENDER_BACKEND_DEPLOY_CHECKLIST.md`
* `VERCEL_ENV_CHECKLIST.md`

---

## Additional Documentation

| Document                             | Description                                            |
| ------------------------------------ | ------------------------------------------------------ |
| `AI_CONTENT_SCANNING.md`             | Technical details of the AI-assisted moderation system |
| `CLERK_WEBHOOK_SETUP.md`             | Clerk webhook and MongoDB synchronization setup        |
| `RENDER_BACKEND_DEPLOY_CHECKLIST.md` | Backend deployment configuration                       |
| `VERCEL_ENV_CHECKLIST.md`            | Environment configuration for Vercel deployment        |

---

## Current Scope & Limitations

Codesuu is an actively developed project.

Some integrations are configuration-dependent and require external services and API credentials to operate fully.

AI moderation should be considered an assistive safety mechanism rather than a guaranteed or comprehensive content-classification system.

The exact functionality available in a deployment depends on the configured services and environment variables.

---

## Roadmap

Potential future improvements include:

* Improved collaborative conflict resolution
* More advanced code execution isolation
* Expanded interview workflows
* Persistent interview reports
* More granular organization/team management
* Enhanced moderation models
* Improved observability and analytics
* Automated testing and CI/CD
* Scalable real-time infrastructure

---

## Contributing

Contributions, bug reports, and feature suggestions are welcome.

For substantial changes, open an issue first to discuss the proposed implementation.

---

## License

This project is licensed under the MIT License.

---

## Author

**Ayush Prajapat**

Computer Science Engineering — AI

* GitHub: [Ayush Prajapat](https://github.com/jacklllkacj)
* Live Project: [codesuu.tech](https://codesuu.tech/)

