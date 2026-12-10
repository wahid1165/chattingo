# Chattingo — Free Setup & Deployment Guide

## Step 1: Connect Neon PostgreSQL (Free Database)

1. Go to `https://neon.tech` and sign up free.
2. Create a project named `chattingo`.
3. Copy the **Connection String** (`postgresql://...sslmode=require`).
4. Paste it into `server/.env`:
   ```env
   DATABASE_URL=postgresql://your_user:your_pass@ep-xxxx.neon.tech/neondb?sslmode=require
   ```
5. Verify the connection from `server/`:
   ```bash
   npm run check-db
   ```
   All tables (`users`, `servers`, `channels`, `messages`) are created automatically on first run.

---

## Step 2: Run Web + Mobile Locally

1. **Start Backend (`server/`):**
   ```bash
   cd server
   npm start
   ```
2. **Start Web App (`chat-app/`):**
   ```bash
   cd chat-app
   npm run dev
   ```
3. **Start Mobile App (`mobile/`):**
   - Put your PC's local Wi-Fi IP (run `ipconfig` on Windows to see your IPv4 address, e.g., `192.168.1.25`) into `mobile/.env` (or enter it right in the mobile app's Server URL box!):
     ```env
     EXPO_PUBLIC_API_URL=http://192.168.1.25:4000
     ```
   - Start Expo:
     ```bash
     cd mobile
     npx expo start
     ```
   - Scan the QR code with **Expo Go** on Android/iOS (for real-time text, servers, channels, reactions, and voice room presence).
   - For **live mobile microphone WebRTC audio**, run an Expo Development Build (`npx expo prebuild` + `npx expo run:android` or free EAS Build).

---

## Step 3: Deploy Online for Free (24/7 Public Access)

### A. Backend on Render.com (Free)
1. Push this repository to GitHub.
2. On `https://render.com`, click **New + -> Blueprint** (uses `render.yaml` automatically) or **Web Service**:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `node index.js`
3. Add Environment Variables:
   - `DATABASE_URL`: your Neon PostgreSQL string
   - `JWT_SECRET`: any long random string
   - `CLIENT_ORIGIN`: your Vercel web URL (e.g. `https://chattingo.vercel.app`)
   - *(Recommended for long-distance / 4G-5G calls)* Add **one** free TURN provider:
     - **Cloudflare Realtime TURN (1TB/month free):** `CLOUDFLARE_TURN_KEY_ID` + `CLOUDFLARE_TURN_API_TOKEN`
     - **Metered Open Relay (free tier):** `METERED_APP_NAME` + `METERED_API_KEY` (or `METERED_SECRET_KEY`)
4. Copy your Render URL (e.g. `https://chattingo-server.onrender.com`).

### B. Web App on Vercel (Free)
1. On `https://vercel.com`, import the same GitHub repository.
2. Set **Root Directory** to `chat-app`.
3. Add Environment Variable:
   - `VITE_API_URL=https://chattingo-server.onrender.com`
4. Deploy — `chat-app/vercel.json` is already configured.

### C. Android `.apk` via Expo EAS (Free)
1. Update `mobile/.env` with `EXPO_PUBLIC_API_URL=https://chattingo-server.onrender.com`.
2. Run:
   ```bash
   cd mobile
   npx eas-cli build -p android --profile preview
   ```
3. Download and install the `.apk` on any Android phone — Web and Mobile users will chat in the same servers in real time.
