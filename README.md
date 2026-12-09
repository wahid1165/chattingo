# Chattingo

**Chattingo** is a real-time multi-platform chat and voice communication application built for **Web** and **Android**, enabling instant team channels, private direct messages, and peer-to-peer live audio rooms.

- **Platforms:** Web (`chat-app/`) & Android Mobile (`mobile/`)
- **Deployment Guide:** See [`DEPLOY.md`](./DEPLOY.md)

---

## How It Works

```mermaid
flowchart LR
  Web["Web Client\n(React + Vite)"] <-- "HTTPS + Socket.IO" --> Server["Backend Server\n(Node.js + Express + Socket.IO)"]
  Mobile["Mobile App\n(React Native + Expo)"] <-- "HTTPS + Socket.IO" --> Server
  Server <-- "SQL / Local Store" --> DB[("PostgreSQL Database")]
  Web <-- "WebRTC Peer Audio" --> Mobile
```

1. **Workspace & Messaging Sync:**
   - Web and Mobile clients connect to a central **Node.js + Express + Socket.IO** backend using environment-configured URLs.
   - Messages, replies, reactions, pinned messages, typing status, presence updates (`Online`, `Away`, `Offline`), servers, and channels sync across all active devices in real time.
   - **Quick Guest Mode** lets visitors join and chat immediately without permanent clutter—guest accounts are cleaned up automatically on logout or disconnect.

2. **Private 1-on-1 Direct Messages:**
   - Dedicated Direct Messages workspace accessible from the left navigation rail, Members drawer, or Quick Search, isolating conversations strictly between participants.

3. **Live Voice Rooms (Phone ↔ Web & Phone ↔ Phone):**
   - Joining a voice channel coordinates peer discovery through Socket.IO signaling, then streams live audio directly peer-to-peer using **WebRTC** (`RTCPeerConnection` on Web and `react-native-webrtc` on Android) with in-call **Mute**, **Deafen**, and **Leave** controls.

4. **Flexible Persistence:**
   - Stores users, servers, channels, and chat history in **PostgreSQL** (`pg`), with an automatic local file storage fallback when no database URL is provided for offline development.

---

## Tech Stack (What Was Used to Build This)

### Backend (`server/`)
| Package | Version | Purpose |
|---|---|---|
| **Express** | `^5.1.0` | HTTP server and workspace/auth controllers |
| **Socket.IO** | `^4.8.1` | Bidirectional real-time events and WebRTC signaling |
| **PostgreSQL (`pg`)** | `^8.16.0` | Cloud database integration |
| **jsonwebtoken** | `^9.0.2` | Token-based session verification |
| **bcryptjs** | `^3.0.2` | Password hashing |
| **cors** & **dotenv** | `^2.8.5` / `^16.5.0` | Cross-origin policy and environment configuration |

### Web Application (`chat-app/`)
| Package | Version | Purpose |
|---|---|---|
| **React & React DOM** | `^19.1.0` | Interactive UI, themes, and animations |
| **Vite** | `^6.3.5` | Fast dev server and production bundler |
| **Socket.IO Client** | `^4.8.4` | Real-time messaging, presence, and voice signaling |
| **Lucide React** | `^0.511.0` | UI icon set |
| **Browser WebRTC** | Native | Peer-to-peer voice streaming |

### Android Mobile App (`mobile/`)
| Package | Version | Purpose |
|---|---|---|
| **React Native & Expo** | `0.88.2` / `~58.1.2` | Native Android interface built via Expo EAS |
| **react-native-webrtc** | `^155.0.2` | Native audio capture & WebRTC voice calls |
| **@config-plugins/react-native-webrtc** | `^15.0.2` | Native audio permissions configuration |
| **react-native-safe-area-context** | `~5.11.1` | Edge-to-edge status bar and gesture bar spacing |
| **AsyncStorage** | `2.2.0` | Local session, theme, and motion preferences |
| **Socket.IO Client** | `^4.8.4` | Live real-time sync with Web & Backend |
| **Lucide React Native** | `^1.89.0` | Mobile icon set |

---

## Key Features

- **Servers, Text & Voice Channels:** Create servers from templates, organize Text & Voice channels, and pin frequently used channels to the top.
- **1-on-1 Direct Messages & Quick Search:** Jump between channels, people, DMs, and past messages instantly.
- **Rich Message Actions:** Quote replies, emoji reactions, message pinning, and pinned message viewer.
- **Live Voice Calling:** Cross-platform audio rooms between Android phones and web browsers with Mute, Deafen, and participant indicators.
- **Presence & Member Directory:** Separate **Online** and **Offline** member counts with status switching (`Online`, `Away`, `Offline`).
- **Customization & Thread Tools:** Switch between **Dark Studio** and **Light Paper** themes, toggle **Reduced Motion** and **Compact Messages**, summarize threads, and export Markdown transcripts.

---

## Project Structure

```text
chattingo/
├── README.md          # Project overview, architecture & tech stack
├── DEPLOY.md          # Environment setup & deployment guide
├── render.yaml        # Deployment manifest for server/
├── server/            # Node.js backend (Express, Socket.IO, PostgreSQL/local store)
├── chat-app/          # React + Vite web client
└── mobile/            # React Native + Expo Android client
```

---

## Local Development

Set your own environment variables locally (never commit `.env` files):

```bash
# 1. Start the backend server
cd server
npm install
npm start

# 2. Start the web client
cd ../chat-app
npm install
npm run dev

# 3. Start the mobile client
cd ../mobile
npm install
npx expo start
```

> **Note:** Live native Android WebRTC voice calls require a native APK build rather than standard Expo Go.
