# Chattingo

**Chattingo** is a real-time multi-platform team chat and voice communication platform built for **Web** (React + Vite) and **Android Mobile** (React Native + Expo), backed by a **Node.js + Express + Socket.IO** server, **Neon PostgreSQL**, and peer-to-peer **WebRTC** audio rooms.

- **Web App (Vercel):** https://chattingo.vercel.app
- **Backend Server:** Node.js + Express + Socket.IO (hosted on Render; configured via environment variables)
- **Mobile App:** Android APK (`v2.0.1`, built with Expo EAS Cloud)
- **Deployment Guide:** See [`DEPLOY.md`](./DEPLOY.md)

---

## How It Works (Architecture)

```mermaid
flowchart LR
  Web["Web Client\n(React 19 + Vite)"] <-- "REST (HTTPS) + Socket.IO" --> Server["Backend Server\n(Express 5 + Socket.IO 4.8)"]
  Mobile["Mobile App v2.0.1\n(React Native 0.88 + Expo 58)"] <-- "REST (HTTPS) + Socket.IO" --> Server
  Server <-- "SQL (pg Pool)" --> DB[("Neon PostgreSQL\n(or local JSON fallback)")]
  Web <-- "WebRTC Peer Audio\n(STUN: stun.l.google.com:19302)" --> Mobile
```

1. **Authentication & Session Bootstrap:**
   - Users join instantly as **Quick Guests** (`POST /api/auth/guest`) or register/sign in with email & `bcryptjs`-hashed passwords (`POST /api/auth/register`, `POST /api/auth/login`).
   - Quick Guest accounts are automatically removed from the database when they log out or disconnect from their last active socket, keeping the member list clean.
   - The server issues a 7-day signed **JWT (`jsonwebtoken`)** used to authenticate all REST requests (`Authorization: Bearer <token>`) and Socket.IO connections (`handshake.auth.token`).
   - On startup, `/api/bootstrap` loads the workspace state (members, servers, accessible channels/DMs, message histories, and active voice room participants).

2. **Real-Time Messaging, Reactions & Private DMs:**
   - Messages (`message:send`), deletions (`message:delete`), emoji reactions (`message:react`), typing indicators (`typing:start` / `typing:stop`), and pinned messages (`message:pin`) synchronize over **Socket.IO** in real time across Web and Mobile clients.
   - **1-on-1 Direct Messages (`POST /api/dms`)** create deterministic DM channels scoped strictly to the two participating user IDs—filtered on `/api/bootstrap` and routed only to participant sockets (`emitToChannelAudience`).

3. **Cross-Platform Voice Calls (Phone ↔ Web & Phone ↔ Phone):**
   - Joining a Voice Channel emits `voice:join` to the Node.js signaling server, which returns existing peers (`voice:peers`) and broadcasts room occupancy (`voice:rooms`).
   - Clients form a **WebRTC mesh** using standard browser `RTCPeerConnection` on Web (`chat-app/src/utils/webrtc.js`) and native `react-native-webrtc` on Android (`mobile/src/voice.js`), exchanging SDP offers/answers and ICE candidates via `voice:signal` using free Google STUN servers (`stun:stun.l.google.com:19302`).

4. **Database & Fallback Storage (`server/db.js`):**
   - When `DATABASE_URL` is configured, Chattingo connects to **Neon PostgreSQL** and auto-initializes the `users`, `servers`, `channels`, and `messages` schema on startup.
   - When `DATABASE_URL` is omitted (for offline local runs or tests), it transparently switches to a persistent local JSON store (`server/data/chattingo.json`).

---

## Tech Stack (What Is Used to Build This)

### Backend (`server/`)
| Package / Tool | Version | Purpose |
|---|---|---|
| **Node.js + Express** | `express ^5.1.0` | REST API server, health checks, security headers, rate limiting |
| **Socket.IO** | `^4.8.1` | Authenticated real-time events, presence, and WebRTC signaling |
| **PostgreSQL (`pg`)** | `^8.16.0` | Cloud persistence with Neon PostgreSQL |
| **JWT (`jsonwebtoken`)** | `^9.0.2` | Stateless bearer authentication (REST + Socket.IO) |
| **bcryptjs** | `^3.0.2` | Password hashing |
| **cors** | `^2.8.5` | Origin allowlisting (`CLIENT_ORIGIN`) |
| **dotenv** | `^16.5.0` | Environment variable loading |

### Web Frontend (`chat-app/`)
| Package / Tool | Version | Purpose |
|---|---|---|
| **React** | `^19.1.0` | Component UI (`AuthGate`, `ServerRail`, `Sidebar`, `MessageStream`, `MemberList`, `AdvancedHoverMenu`) |
| **Vite** | `^6.3.5` | Development server & production bundle build |
| **Socket.IO Client** | `^4.8.4` | Real-time chat, presence, and WebRTC signaling |
| **Lucide React** | `^0.511.0` | Iconography |
| **Browser WebRTC API** | Native | Peer-to-peer voice audio streams |

### Android Mobile App (`mobile/` — `v2.0.1`)
| Package / Tool | Version | Purpose |
|---|---|---|
| **React Native + Expo** | `0.88.2` / `~58.1.2` | Cross-platform native UI built with Expo EAS Cloud |
| **react-native-webrtc** | `^155.0.2` | Native Android audio capture, ICE/SDP, and playback for Phone ↔ Web & Phone ↔ Phone voice |
| **@config-plugins/react-native-webrtc** | `^15.0.2` | Android manifest permissions (`RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`) |
| **react-native-safe-area-context** | `~5.11.1` | Status bar / notch / bottom gesture navigation inset handling |
| **@react-native-async-storage/async-storage** | `2.2.0` | Persistent auth token, theme, and motion preferences |
| **Socket.IO Client** | `^4.8.4` | Real-time sync with Web & Backend |
| **Lucide React Native + SVG** | `^1.89.0` / `15.16.0` | Crisp UI icons |

---

## Repository Structure

```text
chattingo/
├── README.md                  # Architecture, features, API, and build documentation
├── DEPLOY.md                  # Step-by-step free cloud setup (Neon + Render + Vercel)
├── render.yaml                # Render Blueprint config for server/
├── server/
│   ├── index.js               # Express REST API, Socket.IO gateway, rate limits & logging
│   ├── db.js                  # PostgreSQL & local JSON store + schema initializer
│   ├── check-db.js            # Database connectivity check script
│   ├── security.test.js       # 11-check automated security boundary test suite
│   ├── .env.example           # Required server env template (no real secrets)
│   └── package.json
├── chat-app/
│   ├── vercel.json            # Vercel SPA rewrite configuration
│   ├── vite.config.js
│   ├── src/
│   │   ├── App.jsx            # Web workspace state & Socket.IO handlers
│   │   ├── components/        # ServerRail, Sidebar, MessageStream, MemberList, Overlays, Hover Menu
│   │   ├── styles/            # Dark Studio & Light Paper CSS tokens and layout rules
│   │   └── utils/             # REST helper (api.js), WebRTC manager (webrtc.js), motion helpers
│   └── package.json
└── mobile/
    ├── app.json               # Expo config (com.chattingo.app, v2.0.1, adaptive wolf icon)
    ├── eas.json               # Expo EAS preview APK & production build profiles
    ├── App.js                 # Mobile root app, navigation, chat stream, voice bar & modals
    ├── assets/                # Adaptive Android wolf icons, splash screen & UI brand tile
    ├── src/
    │   ├── api.js             # Mobile REST API & AsyncStorage persistence
    │   ├── theme.js           # Dark Studio & Light Paper palettes
    │   ├── voice.js           # Native react-native-webrtc voice manager
    │   └── components/
    │       ├── AuthScreen.js      # Clean Quick Join / Sign In / Register screen
    │       ├── LeftDrawer.js      # Left-to-right animated sidebar (DMs, servers, channels, voice, footer)
    │       ├── MembersSheet.js    # Online / Offline member counts, status cycling & DM actions
    │       ├── SearchModal.js     # Instant search across channels, DMs, members & messages
    │       └── SettingsModal.js   # Tabbed settings: Pinned, Thread Tools, Look & Motion, Manage & Logout
    └── package.json
```

---

## Core Features

### Workspaces, Channels & Voice
- **Servers & Channels:** Create custom colored servers with starter templates (`general`, `design-review`, `Studio Lounge`) and add new **Text** or **Voice** channels.
- **Pinned Channels:** Pin important text channels to the top of the sidebar (`PATCH /api/channels/:id/pin`).
- **Voice Rooms:** Real-time WebRTC audio calls with **Mute**, **Deafen**, **Leave Call**, and live active peer lists synced between Android and Web browsers.

### Messaging, Search & Direct Messages
- **1-on-1 Direct Messages (`DMs`):** Dedicated Home/DM view in the left rail; tap **+** or tap any user in **Members** / **Search** to open a private conversation.
- **Quick Search:** Search channels, DMs, members, and message history (`Ctrl+K` / Search bar on Web; Search modal on Mobile).
- **Rich Interactions:** Quote replies, emoji reactions (`Thumbs Up`, `Heart`, `Flame`), typing indicators, and message pinning/unpinning.

### Settings, Appearance & Accessibility
- **Pinned Messages Viewer:** View and unpin pinned messages in the active channel directly from the Top Bar pill or Settings.
- **Thread Tools:** Generate live thread summaries (message count, participants, reactions, replies) and export clean Markdown transcripts (via browser toast/export on Web or native Android Share sheet on Mobile).
- **Appearance & Motion:** Toggle between **Dark Studio** and **Light Paper** themes, enable **Reduced Motion**, and switch **Compact Messages** mode.
- **Account & Owner Controls:** Presence selector (`Online` / `Away` / `Offline`), owner-gated server & channel deletion, self-account deletion, and instant guest cleanup on logout.

---

## Backend API & Socket.IO Reference

### REST Endpoints (`server/index.js`)
| Method & Path | Auth | Description |
|---|---|---|
| `GET /health` | Public | Health check & active `dbMode` (`postgres` or `local-file`) |
| `POST /api/auth/register` | Public (rate-limited) | Create a persistent user account (`201`) |
| `POST /api/auth/login` | Public (rate-limited) | Authenticate with email/password (`200`) |
| `POST /api/auth/guest` | Public (rate-limited) | Create an ephemeral Quick Guest session (`201`) |
| `POST /api/auth/logout` | Bearer JWT | Marks user `offline` (or deletes guest account) |
| `GET /api/bootstrap` | Bearer JWT | Loads `me`, `users`, `servers`, permitted `channels`/`dm`s, `messagesMap`, `voiceRooms` |
| `POST /api/dms` | Bearer JWT | Opens or creates a private 1-on-1 DM with `recipientId` |
| `POST /api/servers` | Bearer JWT | Creates a new server + starter text & voice channels |
| `DELETE /api/servers/:id` | Bearer JWT (Owner) | Deletes a server (`403` for non-owners or `'home'`) |
| `POST /api/channels` | Bearer JWT | Creates a text or voice channel inside a server |
| `DELETE /api/channels/:id` | Bearer JWT (Owner) | Deletes a server channel (`403` for non-owners or DMs) |
| `PATCH /api/channels/:id/pin` | Bearer JWT | Toggles `pinned` state on a channel |
| `DELETE /api/users/:id` | Bearer JWT (Self) | Deletes own account & revokes active sockets (`403` for other users) |

### Socket.IO Events
- **Chat:** `message:send`, `message:new`, `message:delete`, `message:deleted`, `message:restore`, `message:react`, `message:reacted`, `message:pin`, `message:pinned`
- **Presence & Typing:** `typing:start`, `typing:stop`, `typing:update`, `status:change`, `user:status`, `user:joined`, `user:deleted`
- **Workspace Sync:** `server:created`, `server:deleted`, `channel:created`, `channel:deleted`, `channel:pinned`, `session:revoked`
- **WebRTC Signaling:** `voice:join`, `voice:leave`, `voice:mute`, `voice:peers`, `voice:peer-joined`, `voice:peer-left`, `voice:rooms`, `voice:signal`

---

## Security & Verification (`server/security.test.js`)

Chattingo includes an automated **11-check security boundary suite** (`npm test` in `server/`) verifying:
1. Zero backend secrets (`npg_`, `postgresql://`, `JWT_SECRET`) in client bundles/source.
2. Unauthenticated `/api/bootstrap` rejected (`401`).
3. Cross-user account deletion blocked (`403`).
4. Non-owner server deletion blocked (`403`).
5. Cross-user message deletion rejected.
6. Spoofed undo/restore rejected.
7. Messages over 2,000 characters rejected.
8. Unsafe `javascript:` attachment URLs rejected.
9. Rapid message bursts throttled per user.
10. Third-party DM visibility and message injection blocked.
11. Ephemeral Quick Guest accounts deleted immediately on logout/disconnect.

---

## Local Development

```bash
# 1. Backend (runs on http://localhost:4000; uses local JSON if DATABASE_URL is unset)
cd server
npm install
npm start

# 2. Web App (runs on http://localhost:5173)
cd ../chat-app
npm install
npm run dev

# 3. Mobile App (Expo)
cd ../mobile
npm install
npx expo start
```

> **Note:** Native Android WebRTC voice (`react-native-webrtc`) requires a native build (`npx expo run:android` or EAS Build APK) rather than standard Expo Go. For cloud deployment instructions on Neon, Render, and Vercel, see [`DEPLOY.md`](./DEPLOY.md).
