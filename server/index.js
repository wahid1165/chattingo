import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Server as SocketIOServer } from 'socket.io';
import { createStore } from './db.js';

const PORT = Number(process.env.PORT || 4000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Control 01: Never rely on a known static JWT secret in production
const JWT_SECRET =
  process.env.JWT_SECRET ||
  (IS_PROD ? crypto.randomBytes(32).toString('hex') : 'chattingo_local_dev_secret_only');

const ALLOWED_ORIGINS = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const store = await createStore(process.env.DATABASE_URL || '');

const app = express();
app.disable('x-powered-by');

// Control 19 & 24: Security headers (no-sniff, frame deny, strict referrer)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// Control 19: Restrict CORS origins in production
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
      if (!IS_PROD && /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.|10\.|172\.)/.test(origin)) {
        return cb(null, true);
      }
      return cb(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  })
);

// Control 20: Enforce strict body size limit
app.use(express.json({ limit: '100kb' }));

// Control 23: Sliding-window rate limiter per IP / authenticated user
const rateBuckets = new Map();
function checkRateLimit(key, limit, windowMs) {
  const now = Date.now();
  const list = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - list[0])) / 1000));
    rateBuckets.set(key, list);
    return { allowed: false, retryAfterSec };
  }
  list.push(now);
  rateBuckets.set(key, list);
  return { allowed: true, retryAfterSec: 0 };
}

function rateLimitMiddleware({ scope, limit, windowMs, byUser = false }) {
  return (req, res, next) => {
    const actorKey = byUser && req.auth?.sub ? `u:${req.auth.sub}` : `ip:${req.ip || 'unknown'}`;
    const result = checkRateLimit(`${scope}:${actorKey}`, limit, windowMs);
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSec));
      return res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
        retryAfter: result.retryAfterSec,
      });
    }
    next();
  };
}

// Control 24: Privacy-aware structured event logger (no emails, passwords, tokens, or message bodies)
function logEvent({ actorId = 'anon', action, outcome, resourceId = null }) {
  const entry = {
    ts: new Date().toISOString(),
    actorId,
    action,
    outcome,
    ...(resourceId ? { resourceId } : {}),
  };
  console.log('[audit]', JSON.stringify(entry));
}

// Control 19 & 20: Validate attachments and safe URLs (no javascript:, private IPs, or scripts)
function sanitizeAttachment(att) {
  if (!att) return null;
  if (typeof att !== 'object') return false;
  const title = typeof att.title === 'string' ? att.title.trim().slice(0, 80) : 'attachment';
  const caption = typeof att.caption === 'string' ? att.caption.trim().slice(0, 140) : '';
  const src = typeof att.src === 'string' ? att.src.trim() : '';

  if (!src || src.length > 32000) return false;
  const isSafeSvgData =
    /^data:image\/svg\+xml;utf8,/i.test(src) &&
    !/<script|javascript:|onerror=|onload=/i.test(decodeURIComponent(src));

  if (!isSafeSvgData) {
    return false;
  }

  return {
    id: `att-${Date.now()}`,
    title,
    caption,
    src,
    kind: 'image',
  };
}

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: (origin, cb) => {
      if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
      if (!IS_PROD && /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.|10\.|172\.)/.test(origin)) {
        return cb(null, true);
      }
      return cb(new Error('Origin not allowed'));
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  },
  maxHttpBufferSize: 100 * 1024, // 100 KB Socket payload limit (Control 20)
});

// Live voice rooms: channelId -> Map<socketId, { socketId, userId, muted }>
const voiceRooms = new Map();
// Single-use server-verified undo cache: messageId -> { msg, deletedBy, expiresAt }
const recentDeleted = new Map();

function serializeVoiceRooms() {
  const result = {};
  voiceRooms.forEach((peersMap, channelId) => {
    result[channelId] = Array.from(peersMap.values());
  });
  return result;
}

function signToken(user) {
  return jwt.sign({ sub: user.id, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Missing auth token' });
  try {
    req.auth = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    dbMode: store.mode,
    defaults: { theme: 'dark', lobbyTheme: 'midnight' },
  });
});

const authLimiter = rateLimitMiddleware({ scope: 'auth', limit: 25, windowMs: 60_000 });
const writeLimiter = rateLimitMiddleware({
  scope: 'write',
  limit: 30,
  windowMs: 60_000,
  byUser: true,
});

app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (
      cleanName.length < 2 ||
      cleanName.length > 40 ||
      !cleanEmail.includes('@') ||
      cleanEmail.length > 120 ||
      typeof password !== 'string' ||
      password.length < 4 ||
      password.length > 128
    ) {
      return res.status(400).json({ error: 'Valid name (2-40 chars), email, and password (4-128 chars) required' });
    }
    const existing = await store.findUserByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await store.createUser({
      name: cleanName,
      email: cleanEmail,
      passwordHash,
      isGuest: false,
    });
    const token = signToken(user);
    io.emit('user:joined', { ...user, activity: user.role });
    logEvent({ actorId: user.id, action: 'auth.register', outcome: 'ok' });
    res.status(201).json({ token, user });
  } catch {
    logEvent({ action: 'auth.register', outcome: 'error' });
    res.status(500).json({ error: 'Failed to create account' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!cleanEmail || typeof password !== 'string' || password.length > 128) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const found = await store.findUserByEmail(cleanEmail);
    if (!found) {
      logEvent({ action: 'auth.login', outcome: 'denied' });
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const ok = await bcrypt.compare(password, found.password_hash);
    if (!ok) {
      logEvent({ actorId: found.id, action: 'auth.login', outcome: 'denied' });
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    await store.setUserStatus(found.id, 'online');
    const { password_hash, lobby_theme, ...user } = found;
    user.theme = user.theme || 'dark';
    user.lobbyTheme = user.lobbyTheme || lobby_theme || 'midnight';
    user.status = 'online';
    const token = signToken(user);
    io.emit('user:status', { userId: user.id, status: 'online' });
    logEvent({ actorId: user.id, action: 'auth.login', outcome: 'ok' });
    res.json({ token, user });
  } catch {
    logEvent({ action: 'auth.login', outcome: 'error' });
    res.status(500).json({ error: 'Login failed' });
  }
});

app.post('/api/auth/guest', authLimiter, async (req, res) => {
  try {
    const rawName =
      typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 40) : '';
    const finalName = rawName.length >= 2 ? rawName : `Guest ${Math.floor(100 + Math.random() * 900)}`;
    const email = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@chattingo.local`;
    const passwordHash = await bcrypt.hash(crypto.randomBytes(12).toString('hex'), 8);
    const user = await store.createUser({
      name: finalName,
      email,
      passwordHash,
      role: 'Quick Guest',
      isGuest: true,
    });
    const token = signToken(user);
    io.emit('user:joined', { ...user, activity: user.role });
    logEvent({ actorId: user.id, action: 'auth.guest', outcome: 'ok' });
    res.status(201).json({ token, user });
  } catch {
    logEvent({ action: 'auth.guest', outcome: 'error' });
    res.status(500).json({ error: 'Guest join failed' });
  }
});

app.post('/api/auth/logout', requireAuth, async (req, res) => {
  try {
    const user = await store.findUserById(req.auth.sub);
    if (user?.isGuest) {
      await store.deleteUser(user.id);
      io.emit('user:deleted', { userId: user.id });
      logEvent({ actorId: user.id, action: 'auth.logout_guest_deleted', outcome: 'ok' });
    } else if (user) {
      await store.setUserStatus(user.id, 'offline');
      io.emit('user:status', { userId: user.id, status: 'offline' });
      logEvent({ actorId: user.id, action: 'auth.logout', outcome: 'ok' });
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Logout failed' });
  }
});

// Control 09 & 14: Users can only delete their own account (never another user's)
app.delete('/api/users/:id', requireAuth, writeLimiter, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (targetId !== req.auth.sub) {
      logEvent({ actorId: req.auth.sub, action: 'user.delete', outcome: 'forbidden', resourceId: targetId });
      return res.status(403).json({ error: 'You can only delete your own account' });
    }
    const deleted = await store.deleteUser(targetId);
    if (!deleted) {
      return res.status(404).json({ error: 'User not found' });
    }
    const sockets = await io.fetchSockets();
    sockets
      .filter((s) => s.userId === targetId)
      .forEach((s) => {
        s.emit('session:revoked');
        s.disconnect(true);
      });
    io.emit('user:deleted', { userId: targetId });
    logEvent({ actorId: req.auth.sub, action: 'user.delete', outcome: 'ok', resourceId: targetId });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

app.get('/api/bootstrap', requireAuth, async (req, res) => {
  try {
    const me = await store.findUserById(req.auth.sub);
    if (!me) return res.status(401).json({ error: 'User not found' });
    const data = await store.getBootstrap(req.auth.sub);
    res.json({
      me,
      ...data,
      voiceRooms: serializeVoiceRooms(),
      dbMode: store.mode,
    });
  } catch {
    res.status(500).json({ error: 'Failed to load workspace' });
  }
});

const DEFAULT_STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];
let cachedIcePayload = null;
let cachedIceExpiresAt = 0;

async function buildVoiceIcePayload() {
  if (cachedIcePayload && Date.now() < cachedIceExpiresAt) {
    return cachedIcePayload;
  }

  const iceServers = [...DEFAULT_STUN_SERVERS];
  let hasTurn = false;

  // Option 1: Cloudflare Realtime TURN (free 1TB/mo tier)
  const cfKeyId = process.env.CLOUDFLARE_TURN_KEY_ID?.trim();
  const cfToken = process.env.CLOUDFLARE_TURN_API_TOKEN?.trim();
  if (cfKeyId && cfToken) {
    try {
      const cfRes = await fetch(
        `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(cfKeyId)}/credentials/generate-ice-servers`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ttl: 86400 }),
          signal: AbortSignal.timeout(4000),
        }
      );
      if (cfRes.ok) {
        const data = await cfRes.json();
        if (Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
          iceServers.push(...data.iceServers);
          hasTurn = true;
        }
      }
    } catch {
      // Fall back to next TURN provider or STUN
    }
  }

  // Option 2: Metered.ca Open Relay (free tier via API Key or Secret Key)
  const meteredApp = process.env.METERED_APP_NAME?.trim();
  const meteredApiKey = process.env.METERED_API_KEY?.trim();
  const meteredSecret = process.env.METERED_SECRET_KEY?.trim();
  if (!hasTurn && meteredApp && meteredApiKey) {
    try {
      const mRes = await fetch(
        `https://${encodeURIComponent(meteredApp)}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(meteredApiKey)}`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (mRes.ok) {
        const list = await mRes.json();
        if (Array.isArray(list) && list.length > 0) {
          iceServers.push(...list);
          hasTurn = true;
        }
      }
    } catch {
      // Fall back safely
    }
  } else if (!hasTurn && meteredApp && meteredSecret) {
    try {
      const mRes = await fetch(
        `https://${encodeURIComponent(meteredApp)}.metered.live/api/v1/turn/credential?secretKey=${encodeURIComponent(meteredSecret)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ expiryInSeconds: 14400, label: 'chattingo-voice' }),
          signal: AbortSignal.timeout(4000),
        }
      );
      if (mRes.ok) {
        const cred = await mRes.json();
        if (cred?.username && cred?.password) {
          iceServers.push(
            { urls: 'turn:global.relay.metered.ca:80', username: cred.username, credential: cred.password },
            { urls: 'turn:global.relay.metered.ca:80?transport=tcp', username: cred.username, credential: cred.password },
            { urls: 'turn:global.relay.metered.ca:443', username: cred.username, credential: cred.password },
            { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: cred.username, credential: cred.password }
          );
          hasTurn = true;
        }
      }
    } catch {
      // Fall back safely
    }
  }

  // Option 3: Custom static TURN server(s) via Render env vars
  const customTurn = (process.env.TURN_URLS || process.env.TURN_URL || '').trim();
  if (customTurn) {
    const urls = customTurn
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      iceServers.push({
        urls: urls.length === 1 ? urls[0] : urls,
        username: process.env.TURN_USERNAME || '',
        credential: process.env.TURN_CREDENTIAL || '',
      });
      hasTurn = true;
    }
  }

  const payload = { iceServers, hasTurn };
  // Cache dynamic TURN credentials briefly (15 min) or fallback for 1 min
  cachedIcePayload = payload;
  cachedIceExpiresAt = Date.now() + (hasTurn ? 15 * 60_000 : 60_000);
  return payload;
}

app.get('/api/voice/ice', requireAuth, async (_req, res) => {
  const payload = await buildVoiceIcePayload();
  res.json(payload);
});

// Control 09: Update own profile (color, avatarIcon, bio, display name, theme prefs)
app.patch('/api/users/me', requireAuth, writeLimiter, async (req, res) => {
  try {
    const { name, tone, avatarIcon, bio, theme, lobbyTheme } = req.body || {};
    const updated = await store.updateUserProfile({
      userId: req.auth.sub,
      name,
      tone,
      avatarIcon,
      bio,
      theme,
      lobbyTheme,
    });
    if (!updated) return res.status(404).json({ error: 'User not found' });
    io.emit('user:updated', updated);
    logEvent({ actorId: req.auth.sub, action: 'user.profile_update', outcome: 'ok' });
    res.json({ user: updated });
  } catch {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Control 09 & 10: Create or open a 1-on-1 Direct Message channel between verified user and recipient
app.post('/api/dms', requireAuth, writeLimiter, async (req, res) => {
  try {
    const { recipientId } = req.body || {};
    if (!recipientId || typeof recipientId !== 'string' || recipientId === req.auth.sub) {
      return res.status(400).json({ error: 'Valid recipientId required' });
    }
    const recipient = await store.findUserById(recipientId);
    if (!recipient) {
      return res.status(404).json({ error: 'Recipient not found' });
    }
    const channel = await store.getOrCreateDm({
      userAId: req.auth.sub,
      userBId: recipientId,
      name: recipient.name,
    });
    const sockets = await io.fetchSockets();
    sockets
      .filter((s) => s.userId === req.auth.sub || s.userId === recipientId)
      .forEach((s) => s.emit('channel:created', channel));
    logEvent({ actorId: req.auth.sub, action: 'dm.open', outcome: 'ok', resourceId: channel.id });
    res.status(201).json(channel);
  } catch {
    res.status(500).json({ error: 'Failed to open direct message' });
  }
});

// Control 09 & 10: Delete a 1-on-1 DM chat (only participants)
app.delete('/api/dms/:channelId', requireAuth, writeLimiter, async (req, res) => {
  try {
    const ch = await store.getChannelById(req.params.channelId);
    if (!ch || ch.kind !== 'dm') {
      return res.status(404).json({ error: 'Direct message not found' });
    }
    if (!Array.isArray(ch.dmUsers) || !ch.dmUsers.includes(req.auth.sub)) {
      return res.status(403).json({ error: 'Not a participant of this direct message' });
    }
    await store.deleteChannel(ch.id);
    const sockets = await io.fetchSockets();
    sockets
      .filter((s) => ch.dmUsers.includes(s.userId))
      .forEach((s) => s.emit('channel:deleted', { channelId: ch.id }));
    logEvent({ actorId: req.auth.sub, action: 'dm.delete', outcome: 'ok', resourceId: ch.id });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete direct message' });
  }
});

async function emitFriendUpdate(userIds, payload) {
  const targetSet = new Set(userIds.filter(Boolean));
  const sockets = await io.fetchSockets();
  sockets
    .filter((s) => targetSet.has(s.userId))
    .forEach((s) => s.emit('friend:update', payload));
}

app.post('/api/friends/request', requireAuth, writeLimiter, async (req, res) => {
  try {
    const { targetUserId } = req.body || {};
    if (!targetUserId || typeof targetUserId !== 'string' || targetUserId === req.auth.sub) {
      return res.status(400).json({ error: 'Valid targetUserId required' });
    }
    const target = await store.findUserById(targetUserId);
    if (!target) return res.status(404).json({ error: 'User not found' });
    const friendship = await store.sendFriendRequest({
      requesterId: req.auth.sub,
      targetUserId,
    });
    await emitFriendUpdate([req.auth.sub, targetUserId], { action: 'upsert', friendship });
    res.status(201).json({ friendship });
  } catch {
    res.status(500).json({ error: 'Failed to send friend request' });
  }
});

app.post('/api/friends/respond', requireAuth, writeLimiter, async (req, res) => {
  try {
    const { requestId, action } = req.body || {};
    if (!requestId || (action !== 'accept' && action !== 'decline')) {
      return res.status(400).json({ error: 'Valid requestId and action required' });
    }
    const result = await store.respondFriendRequest({
      requestId,
      userId: req.auth.sub,
      action,
    });
    if (!result) return res.status(404).json({ error: 'Friend request not found' });
    if (result === 'forbidden') return res.status(403).json({ error: 'Not allowed' });
    await emitFriendUpdate([result.requesterId, result.addresseeId], {
      action: result.deleted ? 'delete' : 'upsert',
      friendship: result,
    });
    res.json({ friendship: result });
  } catch {
    res.status(500).json({ error: 'Failed to respond to friend request' });
  }
});

app.delete('/api/friends/:userId', requireAuth, writeLimiter, async (req, res) => {
  try {
    const targetUserId = req.params.userId;
    const removed = await store.removeFriend({ userId: req.auth.sub, targetUserId });
    if (!removed) return res.status(404).json({ error: 'Friendship not found' });
    await emitFriendUpdate([removed.requesterId, removed.addresseeId], {
      action: 'delete',
      friendship: removed,
    });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to remove friend' });
  }
});

app.post('/api/servers', requireAuth, writeLimiter, async (req, res) => {
  try {
    const { name, initials, color, template } = req.body || {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    if (cleanName.length < 2 || cleanName.length > 32) {
      return res.status(400).json({ error: 'Server name must be 2 to 32 characters' });
    }
    const cleanColor = /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#e87b35';
    const cleanTemplate = template === 'community' ? 'community' : 'product';

    const created = await store.createServer({
      name: cleanName,
      initials: (typeof initials === 'string' && initials.trim().slice(0, 2).toUpperCase()) ||
        cleanName.slice(0, 2).toUpperCase(),
      color: cleanColor,
      template: cleanTemplate,
      ownerId: req.auth.sub,
    });
    io.emit('server:created', created);
    logEvent({ actorId: req.auth.sub, action: 'server.create', outcome: 'ok', resourceId: created.server.id });
    res.status(201).json(created);
  } catch {
    res.status(500).json({ error: 'Failed to create server' });
  }
});

// Control 10 & 14: Only the server owner can delete a server
app.delete('/api/servers/:id', requireAuth, writeLimiter, async (req, res) => {
  try {
    if (req.params.id === 'home') {
      return res.status(403).json({ error: 'Direct Messages home cannot be deleted' });
    }
    const srv = await store.getServerById(req.params.id);
    if (!srv) return res.status(404).json({ error: 'Server not found' });
    if (srv.ownerId !== req.auth.sub) {
      logEvent({ actorId: req.auth.sub, action: 'server.delete', outcome: 'forbidden', resourceId: srv.id });
      return res.status(403).json({ error: 'Only the server owner can delete this server' });
    }
    await store.deleteServer(srv.id);
    io.emit('server:deleted', { serverId: srv.id });
    logEvent({ actorId: req.auth.sub, action: 'server.delete', outcome: 'ok', resourceId: srv.id });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete server' });
  }
});

app.post('/api/channels', requireAuth, writeLimiter, async (req, res) => {
  try {
    const { serverId, name, kind, description } = req.body || {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanKind = kind === 'voice' ? 'voice' : 'text';
    if (!serverId || cleanName.length < 2 || cleanName.length > 24) {
      return res.status(400).json({ error: 'Valid serverId and channel name (2-24 chars) required' });
    }
    const srv = await store.getServerById(serverId);
    if (!srv) return res.status(404).json({ error: 'Server not found' });

    const channel = await store.createChannel({
      serverId,
      name: cleanName,
      kind: cleanKind,
      description: typeof description === 'string' ? description.trim().slice(0, 140) : '',
    });
    io.emit('channel:created', channel);
    logEvent({ actorId: req.auth.sub, action: 'channel.create', outcome: 'ok', resourceId: channel.id });
    res.status(201).json(channel);
  } catch {
    res.status(500).json({ error: 'Failed to create channel' });
  }
});

// Control 10 & 14: Only the server owner can delete a channel
app.delete('/api/channels/:id', requireAuth, writeLimiter, async (req, res) => {
  try {
    const ch = await store.getChannelById(req.params.id);
    if (!ch) return res.status(404).json({ error: 'Channel not found' });
    if (ch.kind === 'dm') {
      return res.status(403).json({ error: 'Direct message channels cannot be deleted globally' });
    }
    if (ch.serverOwnerId && ch.serverOwnerId !== req.auth.sub) {
      logEvent({ actorId: req.auth.sub, action: 'channel.delete', outcome: 'forbidden', resourceId: ch.id });
      return res.status(403).json({ error: 'Only the server owner can delete channels' });
    }
    await store.deleteChannel(ch.id);
    io.emit('channel:deleted', { channelId: ch.id });
    logEvent({ actorId: req.auth.sub, action: 'channel.delete', outcome: 'ok', resourceId: ch.id });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete channel' });
  }
});

app.patch('/api/channels/:id/pin', requireAuth, writeLimiter, async (req, res) => {
  try {
    const updated = await store.togglePinChannel(req.params.id);
    if (!updated) return res.status(404).json({ error: 'Channel not found' });
    io.emit('channel:pinned', updated);
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to toggle pin' });
  }
});

// Socket.IO authentication & realtime messaging + WebRTC signaling
io.use((socket, next) => {
  const token = socket.handshake.auth?.token || '';
  if (!token) return next(new Error('Unauthorized'));
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    socket.userId = payload.sub;
    socket.userName = payload.name;
    next();
  } catch {
    next(new Error('Invalid token'));
  }
});

function removeSocketFromAllVoiceRooms(socket) {
  let changed = false;
  voiceRooms.forEach((peersMap, channelId) => {
    if (peersMap.has(socket.id)) {
      peersMap.delete(socket.id);
      socket.leave(`voice:${channelId}`);
      socket.to(`voice:${channelId}`).emit('voice:peer-left', {
        channelId,
        socketId: socket.id,
        userId: socket.userId,
      });
      if (peersMap.size === 0) voiceRooms.delete(channelId);
      changed = true;
    }
  });
  if (changed) {
    io.emit('voice:rooms', serializeVoiceRooms());
  }
}

async function emitToChannelAudience(ch, event, payload, excludeSocketId = null) {
  if (ch?.kind === 'dm' && Array.isArray(ch.dmUsers)) {
    const sockets = await io.fetchSockets();
    sockets
      .filter((s) => ch.dmUsers.includes(s.userId) && s.id !== excludeSocketId)
      .forEach((s) => s.emit(event, payload));
    return;
  }
  if (excludeSocketId) {
    io.except(excludeSocketId).emit(event, payload);
  } else {
    io.emit(event, payload);
  }
}

function canAccessChannel(ch, userId) {
  if (!ch) return false;
  if (ch.kind !== 'dm') return true;
  return Array.isArray(ch.dmUsers) && ch.dmUsers.includes(userId);
}

io.on('connection', (socket) => {
  store
    .setUserStatus(socket.userId, 'online')
    .then(() => io.emit('user:status', { userId: socket.userId, status: 'online' }))
    .catch(() => {});

  socket.on('message:send', async (payload, ack) => {
    try {
      // Control 23: Per-user rate limit on message sends
      const rl = checkRateLimit(`msg:u:${socket.userId}`, 20, 10_000);
      if (!rl.allowed) {
        return typeof ack === 'function' && ack({ ok: false, error: 'Rate limit exceeded' });
      }

      const { channelId, text, replyTo, attachment } = payload || {};
      const cleanText = typeof text === 'string' ? text.trim() : '';

      // Control 20: Reject empty or over-limit messages cleanly
      if (!channelId || !cleanText || cleanText.length > 2000) {
        return typeof ack === 'function' &&
          ack({ ok: false, error: 'Message must be between 1 and 2000 characters' });
      }

      const ch = await store.getChannelById(channelId);
      if (!ch || !canAccessChannel(ch, socket.userId)) {
        return typeof ack === 'function' && ack({ ok: false, error: 'Channel not found or forbidden' });
      }

      // Control 19: Validate attachment URL/content
      const safeAttachment = attachment ? sanitizeAttachment(attachment) : null;
      if (attachment && safeAttachment === false) {
        return typeof ack === 'function' &&
          ack({ ok: false, error: 'Attachment format or URL not allowed' });
      }

      const safeReply =
        replyTo && typeof replyTo === 'object'
          ? {
              author: String(replyTo.author || 'Member').slice(0, 40),
              text: String(replyTo.text || '').slice(0, 200),
            }
          : null;

      const msg = await store.createMessage({
        channelId,
        senderId: socket.userId, // Control 09: Always from verified session
        text: cleanText,
        replyTo: safeReply,
        attachment: safeAttachment,
      });
      await emitToChannelAudience(ch, 'message:new', msg);
      if (typeof ack === 'function') ack({ ok: true, message: msg });
    } catch {
      if (typeof ack === 'function') ack({ ok: false, error: 'Failed to send message' });
    }
  });

  // Control 09 & 14: Only message author can delete their own message
  socket.on('message:delete', async ({ messageId }, ack) => {
    if (!messageId) return;
    const msg = await store.getMessageById(messageId);
    if (!msg) {
      return typeof ack === 'function' && ack({ ok: false, error: 'Not found' });
    }
    if (msg.senderId !== socket.userId) {
      logEvent({ actorId: socket.userId, action: 'message.delete', outcome: 'forbidden', resourceId: messageId });
      return typeof ack === 'function' && ack({ ok: false, error: 'Cannot delete another user message' });
    }
    const ch = await store.getChannelById(msg.channelId);
    const deleted = await store.deleteMessage(messageId);
    if (deleted) {
      recentDeleted.set(messageId, {
        channelId: msg.channelId,
        deletedBy: socket.userId,
        expiresAt: Date.now() + 60_000,
      });
      await emitToChannelAudience(ch, 'message:deleted', deleted);
      if (typeof ack === 'function') ack({ ok: true });
    }
  });

  // Control 09 & 16: Restore only by original deleter, single-use, senderId bound to session
  socket.on('message:restore', async ({ msg }, ack) => {
    if (!msg?.id || !msg?.channelId || typeof msg?.text !== 'string') return;
    const pending = recentDeleted.get(msg.id);
    if (!pending || pending.deletedBy !== socket.userId || pending.expiresAt < Date.now()) {
      return typeof ack === 'function' && ack({ ok: false, error: 'Undo expired or unauthorized' });
    }
    recentDeleted.delete(msg.id);
    const cleanText = msg.text.trim().slice(0, 2000);
    if (!cleanText) return;
    const ch = await store.getChannelById(pending.channelId);
    const restored = await store.createMessage({
      id: msg.id,
      channelId: pending.channelId,
      senderId: socket.userId,
      text: cleanText,
      replyTo: msg.replyTo,
      attachment: sanitizeAttachment(msg.attachment) || null,
    });
    await emitToChannelAudience(ch, 'message:new', restored);
    if (typeof ack === 'function') ack({ ok: true });
  });

  socket.on('message:react', async ({ messageId, key, label }) => {
    const allowedKeys = new Set([
      'heart',
      'thumbs',
      'flame',
      'laugh',
      'party',
      'eyes',
      'hundred',
    ]);
    if (!messageId || !allowedKeys.has(key)) return;
    const msg = await store.getMessageById(messageId);
    const ch = msg ? await store.getChannelById(msg.channelId) : null;
    if (!ch || !canAccessChannel(ch, socket.userId)) return;
    const updated = await store.toggleReaction({
      messageId,
      key,
      label: typeof label === 'string' ? label.slice(0, 24) : key,
      userId: socket.userId,
    });
    if (updated) await emitToChannelAudience(ch, 'message:reacted', updated);
  });

  socket.on('message:pin', async ({ messageId }) => {
    const msg = await store.getMessageById(messageId);
    const ch = msg ? await store.getChannelById(msg.channelId) : null;
    if (!ch || !canAccessChannel(ch, socket.userId)) return;
    const updated = await store.togglePinMessage(messageId);
    if (updated) await emitToChannelAudience(ch, 'message:pinned', updated);
  });

  socket.on('typing:start', async ({ channelId }) => {
    if (!channelId) return;
    const ch = await store.getChannelById(channelId);
    if (!canAccessChannel(ch, socket.userId)) return;
    await emitToChannelAudience(
      ch,
      'typing:update',
      {
        channelId,
        userId: socket.userId,
        name: socket.userName,
        isTyping: true,
      },
      socket.id
    );
  });

  socket.on('typing:stop', async ({ channelId }) => {
    if (!channelId) return;
    const ch = await store.getChannelById(channelId);
    if (!canAccessChannel(ch, socket.userId)) return;
    await emitToChannelAudience(
      ch,
      'typing:update',
      {
        channelId,
        userId: socket.userId,
        name: socket.userName,
        isTyping: false,
      },
      socket.id
    );
  });

  socket.on('status:change', async ({ status }) => {
    const allowed = new Set(['online', 'away', 'offline']);
    if (!allowed.has(status)) return;
    await store.setUserStatus(socket.userId, status);
    io.emit('user:status', { userId: socket.userId, status });
  });

  // WebRTC Voice Room Signaling
  socket.on('voice:join', ({ channelId, muted }) => {
    if (!channelId) return;
    removeSocketFromAllVoiceRooms(socket);

    if (!voiceRooms.has(channelId)) {
      voiceRooms.set(channelId, new Map());
    }
    const peersMap = voiceRooms.get(channelId);
    const existingPeers = Array.from(peersMap.values());

    peersMap.set(socket.id, {
      socketId: socket.id,
      userId: socket.userId,
      muted: Boolean(muted),
    });
    socket.join(`voice:${channelId}`);

    socket.emit('voice:peers', { channelId, peers: existingPeers });
    socket.to(`voice:${channelId}`).emit('voice:peer-joined', {
      channelId,
      socketId: socket.id,
      userId: socket.userId,
    });

    io.emit('voice:rooms', serializeVoiceRooms());
  });

  socket.on('voice:leave', () => {
    removeSocketFromAllVoiceRooms(socket);
  });

  socket.on('voice:mute', ({ muted }) => {
    let changed = false;
    voiceRooms.forEach((peersMap) => {
      const peer = peersMap.get(socket.id);
      if (peer) {
        peer.muted = Boolean(muted);
        changed = true;
      }
    });
    if (changed) io.emit('voice:rooms', serializeVoiceRooms());
  });

  socket.on('voice:signal', ({ toSocketId, signal }) => {
    if (!toSocketId || !signal) return;
    io.to(toSocketId).emit('voice:signal', {
      fromSocketId: socket.id,
      fromUserId: socket.userId,
      signal,
    });
  });

  socket.on('disconnect', async () => {
    removeSocketFromAllVoiceRooms(socket);
    const sockets = await io.fetchSockets();
    const stillConnected = sockets.some((s) => s.userId === socket.userId);
    if (!stillConnected) {
      const u = await store.findUserById(socket.userId);
      if (u?.isGuest) {
        await store.deleteUser(u.id);
        io.emit('user:deleted', { userId: u.id });
        logEvent({ actorId: u.id, action: 'guest.disconnect_deleted', outcome: 'ok' });
      } else {
        await store.setUserStatus(socket.userId, 'offline');
        io.emit('user:status', { userId: socket.userId, status: 'offline' });
      }
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[chattingo-server] Listening on http://localhost:${PORT} (mode: ${store.mode})`);
});
