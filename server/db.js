import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_DB_PATH = path.join(__dirname, 'data', 'chattingo.json');

const { Pool } = pg;

const AVATAR_TONES = ['#e87b35', '#4cc38a', '#7fa8c9', '#d4a359', '#a68bc4'];
const ALLOWED_THEMES = new Set(['dark', 'light']);
const ALLOWED_LOBBY_THEMES = new Set(['studio', 'ember-grid', 'midnight', 'forest', 'warm-sunset']);

function makeInitials(name) {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'RL'
  );
}

function formatTime(isoOrDate) {
  const d = isoOrDate ? new Date(isoOrDate) : new Date();
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatDateGroup(isoOrDate) {
  const d = isoOrDate ? new Date(isoOrDate) : new Date();
  const today = new Date();
  const isSameDay =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  return isSameDay ? 'Today' : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

/**
 * Creates either a Neon PostgreSQL-backed store (when DATABASE_URL is provided)
 * or an in-memory store with the exact same async API (for instant local testing).
 */
export async function createStore(databaseUrl) {
  if (!databaseUrl) {
    console.log('[db] No DATABASE_URL set — using persistent local JSON store (server/data/chattingo.json).');
    return createLocalFileStore();
  }

  console.log('[db] Connecting to PostgreSQL...');
  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes('localhost') ? false : { rejectUnauthorized: false },
  });

  await initPostgresSchema(pool);
  return createPostgresStore(pool);
}

async function initPostgresSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      initials TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Member',
      tone TEXT NOT NULL DEFAULT '#e87b35',
      status TEXT NOT NULL DEFAULT 'online',
      is_guest BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS is_guest BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_icon TEXT NOT NULL DEFAULT '';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS theme TEXT NOT NULL DEFAULT 'dark';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS lobby_theme TEXT NOT NULL DEFAULT 'midnight';

    CREATE TABLE IF NOT EXISTS friendships (
      id TEXT PRIMARY KEY,
      requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      addressee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(requester_id, addressee_id)
    );

    CREATE TABLE IF NOT EXISTS servers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      initials TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#e87b35',
      owner_id TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS channels (
      id TEXT PRIMARY KEY,
      server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'text',
      pinned BOOLEAN NOT NULL DEFAULT FALSE,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      dm_users JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE channels ADD COLUMN IF NOT EXISTS dm_users JSONB NOT NULL DEFAULT '[]'::jsonb;

    INSERT INTO servers (id, name, initials, color, owner_id)
    VALUES ('home', 'Direct Messages', 'DM', '#e87b35', 'system')
    ON CONFLICT (id) DO NOTHING;

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      reply_to JSONB,
      attachment JSONB,
      reactions JSONB NOT NULL DEFAULT '[]'::jsonb,
      pinned BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM servers');
  if (rows[0].count === 0) {
    const demoHash = await bcrypt.hash('demo1234', 10);
    await pool.query(
      `INSERT INTO users (id, name, initials, email, password_hash, role, tone, status)
       VALUES
         ('u-nora', 'Nora Lindqvist', 'NL', 'nora@chattingo.demo', $1, 'Design Lead', '#4cc38a', 'online'),
         ('u-tarik', 'Tarik Mansour', 'TM', 'tarik@chattingo.demo', $1, 'Motion & Systems', '#d4a359', 'online')
       ON CONFLICT (id) DO NOTHING`,
      [demoHash]
    );
    await pool.query(
      `INSERT INTO servers (id, name, initials, color, owner_id)
       VALUES
         ('srv-studio', 'Chattingo Studio', 'CS', '#e87b35', 'u-nora'),
         ('srv-design', 'Design Systems', 'DS', '#4cc38a', 'u-nora')
       ON CONFLICT (id) DO NOTHING`
    );
    await pool.query(
      `INSERT INTO channels (id, server_id, name, kind, pinned, description, sort_order)
       VALUES
         ('ch-design-crit', 'srv-studio', 'design-crit', 'text', TRUE, 'Interface reviews, interaction timing, and motion checks.', 0),
         ('ch-general', 'srv-studio', 'general', 'text', FALSE, 'Team updates and quick check-ins.', 1),
         ('vc-lounge', 'srv-studio', 'Studio Lounge', 'voice', FALSE, 'Drop-in voice room for pairing.', 2),
         ('ch-tokens', 'srv-design', 'tokens', 'text', TRUE, 'Neutral ramps and spacing tokens.', 0)
       ON CONFLICT (id) DO NOTHING`
    );
    await pool.query(
      `INSERT INTO messages (id, channel_id, sender_id, text, reactions, pinned)
       VALUES
         ('m-seed-1', 'ch-design-crit', 'u-nora', 'Welcome to Chattingo backed by PostgreSQL + Socket.IO. Open two browser tabs to test live chat and WebRTC voice.', '[{"key":"thumbs","label":"Approve","count":2,"active":false}]'::jsonb, TRUE),
         ('m-seed-2', 'ch-general', 'u-tarik', 'Server and channel creation sync across every connected client.', '[]'::jsonb, FALSE)
       ON CONFLICT (id) DO NOTHING`
    );
  }
}

function createPostgresStore(pool) {
  function mapMessage(row) {
    return {
      id: row.id,
      channelId: row.channel_id,
      senderId: row.sender_id,
      dateGroup: formatDateGroup(row.created_at),
      time: formatTime(row.created_at),
      text: row.text,
      replyTo: row.reply_to || undefined,
      attachment: row.attachment || undefined,
      reactions: Array.isArray(row.reactions) ? row.reactions : [],
      pinned: Boolean(row.pinned),
    };
  }

  return {
    mode: 'postgres',

    async findUserByEmail(email) {
      const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [
        email.toLowerCase(),
      ]);
      return rows[0] || null;
    },

    async findUserById(id) {
      const { rows } = await pool.query(
        'SELECT id, name, initials, email, role, tone, status, is_guest AS "isGuest", avatar_icon AS "avatarIcon", bio, theme, lobby_theme AS "lobbyTheme" FROM users WHERE id = $1',
        [id]
      );
      return rows[0] || null;
    },

    async createUser({ name, email, passwordHash, role = 'Member', isGuest = false }) {
      const id = `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const initials = makeInitials(name);
      const tone = AVATAR_TONES[Math.floor(Math.random() * AVATAR_TONES.length)];
      const { rows } = await pool.query(
        `INSERT INTO users (id, name, initials, email, password_hash, role, tone, status, is_guest, avatar_icon, bio, theme, lobby_theme)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'online', $8, '', '', 'dark', 'midnight')
         RETURNING id, name, initials, email, role, tone, status, is_guest AS "isGuest", avatar_icon AS "avatarIcon", bio, theme, lobby_theme AS "lobbyTheme"`,
        [id, name.trim(), initials, email.toLowerCase(), passwordHash, role, tone, Boolean(isGuest)]
      );
      return rows[0];
    },

    async updateUserProfile({ userId, name, tone, avatarIcon, bio, theme, lobbyTheme }) {
      const cur = await this.findUserById(userId);
      if (!cur) return null;
      const nextName = typeof name === 'string' && name.trim().length >= 2 ? name.trim().slice(0, 40) : cur.name;
      const nextInitials = makeInitials(nextName);
      const nextTone = /^#[0-9a-f]{6}$/i.test(tone || '') ? tone : cur.tone;
      const nextIcon = typeof avatarIcon === 'string' ? avatarIcon.trim().slice(0, 8) : cur.avatarIcon || '';
      const nextBio = typeof bio === 'string' ? bio.trim().slice(0, 180) : cur.bio || '';
      const nextTheme = ALLOWED_THEMES.has(theme) ? theme : cur.theme || 'dark';
      const nextLobbyTheme = ALLOWED_LOBBY_THEMES.has(lobbyTheme)
        ? lobbyTheme
        : cur.lobbyTheme || 'midnight';
      const { rows } = await pool.query(
        `UPDATE users SET name = $1, initials = $2, tone = $3, avatar_icon = $4, bio = $5, theme = $6, lobby_theme = $7
         WHERE id = $8
         RETURNING id, name, initials, role, tone, status, is_guest AS "isGuest", avatar_icon AS "avatarIcon", bio, theme, lobby_theme AS "lobbyTheme"`,
        [nextName, nextInitials, nextTone, nextIcon, nextBio, nextTheme, nextLobbyTheme, userId]
      );
      return rows[0] ? { ...rows[0], activity: rows[0].role } : null;
    },

    async deleteUser(userId) {
      const { rowCount } = await pool.query('DELETE FROM users WHERE id = $1', [userId]);
      return rowCount > 0;
    },

    async setUserStatus(userId, status) {
      await pool.query('UPDATE users SET status = $1 WHERE id = $2', [status, userId]);
    },

    async getBootstrap(userId) {
      const [usersRes, serversRes, channelsRes, msgsRes, friendsRes] = await Promise.all([
        pool.query('SELECT id, name, initials, role, tone, status, is_guest AS "isGuest", avatar_icon AS "avatarIcon", bio, theme, lobby_theme AS "lobbyTheme" FROM users'),
        pool.query('SELECT * FROM servers ORDER BY created_at ASC'),
        pool.query('SELECT * FROM channels ORDER BY sort_order ASC, created_at ASC'),
        pool.query('SELECT * FROM messages ORDER BY created_at ASC'),
        userId
          ? pool.query(
              'SELECT id, requester_id AS "requesterId", addressee_id AS "addresseeId", status FROM friendships WHERE requester_id = $1 OR addressee_id = $1',
              [userId]
            )
          : Promise.resolve({ rows: [] }),
      ]);

      const users = {};
      usersRes.rows.forEach((u) => {
        users[u.id] = { ...u, activity: u.role };
      });

      const servers = serversRes.rows
        .filter((s) => s.id !== 'home')
        .map((s) => ({
          id: s.id,
          name: s.name,
          initials: s.initials,
          color: s.color,
          ownerId: s.owner_id,
          members: Object.keys(users),
        }));

      const channels = channelsRes.rows
        .map((c) => ({
          id: c.id,
          serverId: c.server_id,
          name: c.name,
          kind: c.kind,
          pinned: c.pinned,
          unread: 0,
          description: c.description,
          sortOrder: c.sort_order,
          dmUsers: Array.isArray(c.dm_users) ? c.dm_users : [],
          activeSpeakers: c.kind === 'voice' ? [] : undefined,
        }))
        .filter((c) => c.kind !== 'dm' || (userId && c.dmUsers.includes(userId)));

      const visibleIds = new Set(channels.map((c) => c.id));
      const messagesMap = {};
      channels.forEach((c) => {
        if (c.kind !== 'voice') messagesMap[c.id] = [];
      });
      msgsRes.rows.forEach((r) => {
        if (!visibleIds.has(r.channel_id)) return;
        if (!messagesMap[r.channel_id]) messagesMap[r.channel_id] = [];
        messagesMap[r.channel_id].push(mapMessage(r));
      });

      return { users, servers, channels, messagesMap, friendships: friendsRes.rows };
    },

    async createServer({ name, initials, color, template, ownerId }) {
      const srvId = `srv-${Date.now()}`;
      await pool.query(
        'INSERT INTO servers (id, name, initials, color, owner_id) VALUES ($1, $2, $3, $4, $5)',
        [srvId, name, initials, color, ownerId]
      );

      const secondSlug = template === 'product' ? 'design-review' : 'hangout';
      const voiceName = template === 'product' ? 'Voice Lounge' : 'Voice Room';
      const chGenId = `ch-${Date.now()}-gen`;
      const chSecId = `ch-${Date.now()}-sec`;
      const vcId = `vc-${Date.now()}`;

      await pool.query(
        `INSERT INTO channels (id, server_id, name, kind, pinned, description, sort_order)
         VALUES
           ($1, $4, 'general', 'text', FALSE, $5, 0),
           ($2, $4, $6, 'text', FALSE, $7, 1),
           ($3, $4, $8, 'voice', FALSE, $9, 2)`,
        [
          chGenId,
          chSecId,
          vcId,
          srvId,
          `Main chat for ${name}`,
          secondSlug,
          `${name} collaboration`,
          voiceName,
          `Voice channel in ${name}`,
        ]
      );

      const msgId = `m-${Date.now()}`;
      await pool.query(
        'INSERT INTO messages (id, channel_id, sender_id, text) VALUES ($1, $2, $3, $4)',
        [msgId, chGenId, ownerId, `Created ${name}. Invite teammates or join the voice channel.`]
      );

      const { rows: msgRows } = await pool.query('SELECT * FROM messages WHERE id = $1', [msgId]);
      return {
        server: { id: srvId, name, initials, color, ownerId },
        channels: [
          { id: chGenId, serverId: srvId, name: 'general', kind: 'text', pinned: false, unread: 0, description: `Main chat for ${name}` },
          { id: chSecId, serverId: srvId, name: secondSlug, kind: 'text', pinned: false, unread: 0, description: `${name} collaboration` },
          { id: vcId, serverId: srvId, name: voiceName, kind: 'voice', pinned: false, unread: 0, description: `Voice channel in ${name}`, activeSpeakers: [] },
        ],
        initialMessages: { [chGenId]: [mapMessage(msgRows[0])], [chSecId]: [] },
      };
    },

    async getServerById(serverId) {
      const { rows } = await pool.query('SELECT id, name, owner_id AS "ownerId" FROM servers WHERE id = $1', [
        serverId,
      ]);
      return rows[0] || null;
    },

    async getChannelById(channelId) {
      const { rows } = await pool.query(
        'SELECT c.id, c.server_id AS "serverId", c.kind, c.dm_users AS "dmUsers", s.owner_id AS "serverOwnerId" FROM channels c JOIN servers s ON c.server_id = s.id WHERE c.id = $1',
        [channelId]
      );
      return rows[0] || null;
    },

    async getOrCreateDm({ userAId, userBId, name }) {
      const pair = [userAId, userBId].sort();
      const id = `dm--${pair[0]}--${pair[1]}`;
      await pool.query(
        `INSERT INTO servers (id, name, initials, color, owner_id)
         VALUES ('home', 'Direct Messages', 'DM', '#e87b35', 'system')
         ON CONFLICT (id) DO NOTHING`
      );
      await pool.query(
        `INSERT INTO channels (id, server_id, name, kind, pinned, description, sort_order, dm_users)
         VALUES ($1, 'home', $2, 'dm', FALSE, 'Direct message', 0, $3::jsonb)
         ON CONFLICT (id) DO NOTHING`,
        [id, name || 'Direct Message', JSON.stringify(pair)]
      );
      const { rows } = await pool.query('SELECT * FROM channels WHERE id = $1', [id]);
      const c = rows[0];
      return {
        id: c.id,
        serverId: c.server_id,
        name: c.name,
        kind: c.kind,
        pinned: c.pinned,
        unread: 0,
        description: c.description,
        dmUsers: Array.isArray(c.dm_users) ? c.dm_users : pair,
      };
    },

    async getMessageById(messageId) {
      const { rows } = await pool.query(
        'SELECT id, channel_id AS "channelId", sender_id AS "senderId" FROM messages WHERE id = $1',
        [messageId]
      );
      return rows[0] || null;
    },

    async deleteServer(serverId) {
      await pool.query('DELETE FROM servers WHERE id = $1', [serverId]);
    },

    async createChannel({ serverId, name, kind, description }) {
      const id = `${kind === 'voice' ? 'vc' : 'ch'}-${Date.now()}`;
      const { rows } = await pool.query(
        `INSERT INTO channels (id, server_id, name, kind, pinned, description, sort_order)
         VALUES ($1, $2, $3, $4, FALSE, $5, 99) RETURNING *`,
        [id, serverId, name, kind, description || '']
      );
      const c = rows[0];
      return {
        id: c.id,
        serverId: c.server_id,
        name: c.name,
        kind: c.kind,
        pinned: c.pinned,
        unread: 0,
        description: c.description,
        activeSpeakers: c.kind === 'voice' ? [] : undefined,
      };
    },

    async deleteChannel(channelId) {
      await pool.query('DELETE FROM channels WHERE id = $1', [channelId]);
    },

    async togglePinChannel(channelId) {
      const { rows } = await pool.query(
        'UPDATE channels SET pinned = NOT pinned WHERE id = $1 RETURNING id, pinned',
        [channelId]
      );
      return rows[0] || null;
    },

    async createMessage({ id, channelId, senderId, text, replyTo, attachment }) {
      const msgId = id || `m-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const { rows } = await pool.query(
        `INSERT INTO messages (id, channel_id, sender_id, text, reply_to, attachment, reactions, pinned)
         VALUES ($1, $2, $3, $4, $5, $6, '[]'::jsonb, FALSE)
         RETURNING *`,
        [
          msgId,
          channelId,
          senderId,
          text,
          replyTo ? JSON.stringify(replyTo) : null,
          attachment ? JSON.stringify(attachment) : null,
        ]
      );
      return mapMessage(rows[0]);
    },

    async deleteMessage(messageId) {
      const { rows } = await pool.query(
        'DELETE FROM messages WHERE id = $1 RETURNING id, channel_id',
        [messageId]
      );
      return rows[0] ? { id: rows[0].id, channelId: rows[0].channel_id } : null;
    },

    async toggleReaction({ messageId, key, label, userId }) {
      const { rows } = await pool.query('SELECT id, channel_id, reactions FROM messages WHERE id = $1', [
        messageId,
      ]);
      if (!rows[0]) return null;

      let reactions = Array.isArray(rows[0].reactions) ? [...rows[0].reactions] : [];
      const idx = reactions.findIndex((r) => r.key === key);
      if (idx >= 0) {
        const curUsers = Array.isArray(reactions[idx].users) ? reactions[idx].users : [];
        const hasReacted = userId && curUsers.includes(userId);
        const nextUsers = hasReacted
          ? curUsers.filter((id) => id !== userId)
          : userId
          ? [...curUsers, userId]
          : curUsers;
        if (nextUsers.length === 0) {
          reactions.splice(idx, 1);
        } else {
          reactions[idx] = {
            ...reactions[idx],
            users: nextUsers,
            count: nextUsers.length,
          };
        }
      } else if (userId) {
        reactions.push({ key, label: label || key, users: [userId], count: 1 });
      }

      await pool.query('UPDATE messages SET reactions = $1 WHERE id = $2', [
        JSON.stringify(reactions),
        messageId,
      ]);
      return { id: messageId, channelId: rows[0].channel_id, reactions };
    },

    async sendFriendRequest({ requesterId, targetUserId }) {
      const existingRes = await pool.query(
        `SELECT id, requester_id AS "requesterId", addressee_id AS "addresseeId", status
         FROM friendships
         WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)`,
        [requesterId, targetUserId]
      );
      if (existingRes.rows[0]) {
        const row = existingRes.rows[0];
        if (row.status === 'pending' && row.requesterId === targetUserId) {
          await pool.query("UPDATE friendships SET status = 'accepted' WHERE id = $1", [row.id]);
          return { ...row, status: 'accepted' };
        }
        return row;
      }
      const id = `fr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const { rows } = await pool.query(
        `INSERT INTO friendships (id, requester_id, addressee_id, status)
         VALUES ($1, $2, $3, 'pending')
         RETURNING id, requester_id AS "requesterId", addressee_id AS "addresseeId", status`,
        [id, requesterId, targetUserId]
      );
      return rows[0];
    },

    async respondFriendRequest({ requestId, userId, action }) {
      const { rows } = await pool.query(
        'SELECT id, requester_id AS "requesterId", addressee_id AS "addresseeId", status FROM friendships WHERE id = $1',
        [requestId]
      );
      const row = rows[0];
      if (!row) return null;
      if (row.requesterId !== userId && row.addresseeId !== userId) return 'forbidden';
      if (action === 'accept') {
        if (row.addresseeId !== userId) return 'forbidden';
        await pool.query("UPDATE friendships SET status = 'accepted' WHERE id = $1", [requestId]);
        return { ...row, status: 'accepted', deleted: false };
      }
      await pool.query('DELETE FROM friendships WHERE id = $1', [requestId]);
      return { ...row, deleted: true };
    },

    async removeFriend({ userId, targetUserId }) {
      const { rows } = await pool.query(
        `DELETE FROM friendships
         WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)
         RETURNING id, requester_id AS "requesterId", addressee_id AS "addresseeId"`,
        [userId, targetUserId]
      );
      return rows[0] || null;
    },

    async togglePinMessage(messageId) {
      const { rows } = await pool.query(
        'UPDATE messages SET pinned = NOT pinned WHERE id = $1 RETURNING id, channel_id, pinned',
        [messageId]
      );
      return rows[0]
        ? { id: rows[0].id, channelId: rows[0].channel_id, pinned: rows[0].pinned }
        : null;
    },
  };
}

function createLocalFileStore() {
  const demoHash = bcrypt.hashSync('demo1234', 10);

  const seedState = {
    users: {
      'u-nora': {
        id: 'u-nora',
        name: 'Nora Lindqvist',
        initials: 'NL',
        email: 'nora@chattingo.demo',
        password_hash: demoHash,
        role: 'Design Lead',
        tone: '#4cc38a',
        status: 'offline',
        isGuest: false,
      },
      'u-tarik': {
        id: 'u-tarik',
        name: 'Tarik Mansour',
        initials: 'TM',
        email: 'tarik@chattingo.demo',
        password_hash: demoHash,
        role: 'Motion & Systems',
        tone: '#d4a359',
        status: 'offline',
        isGuest: false,
      },
      'u-maya': {
        id: 'u-maya',
        name: 'Maya Sato',
        initials: 'MS',
        email: 'maya@chattingo.demo',
        password_hash: demoHash,
        role: 'Staff Frontend',
        tone: '#7fa8c9',
        status: 'offline',
        isGuest: false,
      },
    },
    servers: [
      { id: 'srv-studio', name: 'Chattingo Studio', initials: 'CS', color: '#e87b35', ownerId: 'u-nora' },
      { id: 'srv-design', name: 'Design Systems', initials: 'DS', color: '#4cc38a', ownerId: 'u-nora' },
    ],
    channels: [
      { id: 'ch-design-crit', serverId: 'srv-studio', name: 'design-crit', kind: 'text', pinned: true, unread: 0, description: 'Interface reviews, interaction timing, and motion checks.' },
      { id: 'ch-general', serverId: 'srv-studio', name: 'general', kind: 'text', pinned: false, unread: 0, description: 'Team updates and quick check-ins.' },
      { id: 'vc-lounge', serverId: 'srv-studio', name: 'Studio Lounge', kind: 'voice', pinned: false, unread: 0, description: 'Real WebRTC voice channel.', activeSpeakers: [] },
      { id: 'ch-tokens', serverId: 'srv-design', name: 'tokens', kind: 'text', pinned: true, unread: 0, description: 'Neutral ramps and spacing tokens.' },
    ],
    messagesMap: {
      'ch-design-crit': [
        {
          id: 'm-seed-1',
          channelId: 'ch-design-crit',
          senderId: 'u-nora',
          dateGroup: 'Today',
          time: formatTime(),
          text: 'Connected to live Node.js + Socket.IO backend. Open a second browser tab or mobile app to test real-time messages and WebRTC voice calls.',
          reactions: [{ key: 'thumbs', label: 'Approve', count: 2 }],
          pinned: true,
        },
      ],
      'ch-general': [
        {
          id: 'm-seed-2',
          channelId: 'ch-general',
          senderId: 'u-tarik',
          dateGroup: 'Today',
          time: formatTime(),
          text: 'Servers, channels, and reactions sync over Socket.IO and persist locally.',
          reactions: [],
          pinned: false,
        },
      ],
      'ch-tokens': [],
    },
  };

  fs.mkdirSync(path.dirname(LOCAL_DB_PATH), { recursive: true });
  let state;
  if (fs.existsSync(LOCAL_DB_PATH)) {
    try {
      state = JSON.parse(fs.readFileSync(LOCAL_DB_PATH, 'utf8'));
      // Drop any leftover guest accounts from an unexpected shutdown
      Object.values(state.users || {}).forEach((u) => {
        if (u.isGuest) delete state.users[u.id];
      });
    } catch {
      state = seedState;
    }
  } else {
    state = seedState;
  }

  function persist() {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(state, null, 2), 'utf8');
  }
  persist();

  return {
    mode: 'local-file',

    async findUserByEmail(email) {
      return (
        Object.values(state.users).find(
          (u) => u.email.toLowerCase() === email.toLowerCase()
        ) || null
      );
    },

    async findUserById(id) {
      const u = state.users[id];
      if (!u) return null;
      const { password_hash, ...pub } = u;
      return {
        ...pub,
        theme: pub.theme || 'dark',
        lobbyTheme: pub.lobbyTheme || 'midnight',
      };
    },

    async createUser({ name, email, passwordHash, role = 'Member', isGuest = false }) {
      const id = `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const user = {
        id,
        name: name.trim(),
        initials: makeInitials(name),
        email: email.toLowerCase(),
        password_hash: passwordHash,
        role,
        tone: AVATAR_TONES[Math.floor(Math.random() * AVATAR_TONES.length)],
        avatarIcon: '',
        bio: '',
        theme: 'dark',
        lobbyTheme: 'midnight',
        status: 'online',
        isGuest: Boolean(isGuest),
      };
      state.users[id] = user;
      persist();
      const { password_hash, ...pub } = user;
      return pub;
    },

    async updateUserProfile({ userId, name, tone, avatarIcon, bio, theme, lobbyTheme }) {
      const u = state.users[userId];
      if (!u) return null;
      if (typeof name === 'string' && name.trim().length >= 2) {
        u.name = name.trim().slice(0, 40);
        u.initials = makeInitials(u.name);
      }
      if (/^#[0-9a-f]{6}$/i.test(tone || '')) u.tone = tone;
      if (typeof avatarIcon === 'string') u.avatarIcon = avatarIcon.trim().slice(0, 8);
      if (typeof bio === 'string') u.bio = bio.trim().slice(0, 180);
      if (ALLOWED_THEMES.has(theme)) u.theme = theme;
      if (ALLOWED_LOBBY_THEMES.has(lobbyTheme)) u.lobbyTheme = lobbyTheme;
      persist();
      const { password_hash, ...pub } = u;
      return { ...pub, activity: u.role };
    },

    async deleteUser(userId) {
      if (!state.users[userId]) return false;
      delete state.users[userId];
      Object.keys(state.messagesMap).forEach((cid) => {
        state.messagesMap[cid] = state.messagesMap[cid].filter(
          (m) => m.senderId !== userId
        );
      });
      persist();
      return true;
    },

    async setUserStatus(userId, status) {
      if (state.users[userId]) {
        state.users[userId].status = status;
        persist();
      }
    },

    async getBootstrap(userId) {
      const users = {};
      Object.values(state.users).forEach((u) => {
        users[u.id] = {
          id: u.id,
          name: u.name,
          initials: u.initials,
          role: u.role,
          tone: u.tone,
          avatarIcon: u.avatarIcon || '',
          bio: u.bio || '',
          theme: u.theme || 'dark',
          lobbyTheme: u.lobbyTheme || 'midnight',
          status: u.status,
          isGuest: Boolean(u.isGuest),
          activity: u.role,
        };
      });
      const memberIds = Object.keys(users);
      const servers = state.servers
        .filter((s) => s.id !== 'home')
        .map((s) => ({ ...s, members: memberIds }));
      const channels = state.channels
        .map((c) => ({ ...c }))
        .filter((c) => c.kind !== 'dm' || (userId && Array.isArray(c.dmUsers) && c.dmUsers.includes(userId)));
      const visibleIds = new Set(channels.map((c) => c.id));
      const messagesMap = {};
      channels.forEach((c) => {
        if (c.kind !== 'voice') {
          messagesMap[c.id] = state.messagesMap[c.id] || [];
        }
      });
      Object.keys(state.messagesMap).forEach((cid) => {
        if (visibleIds.has(cid) && !messagesMap[cid]) {
          messagesMap[cid] = state.messagesMap[cid];
        }
      });
      const friendships = (state.friendships || []).filter(
        (f) => userId && (f.requesterId === userId || f.addresseeId === userId)
      );
      return {
        users,
        servers,
        channels,
        messagesMap,
        friendships,
      };
    },

    async createServer({ name, initials, color, template, ownerId }) {
      const srvId = `srv-${Date.now()}`;
      const server = { id: srvId, name, initials, color, ownerId };
      state.servers.push(server);

      const secondSlug = template === 'product' ? 'design-review' : 'hangout';
      const voiceName = template === 'product' ? 'Voice Lounge' : 'Voice Room';
      const chGen = {
        id: `ch-${Date.now()}-gen`,
        serverId: srvId,
        name: 'general',
        kind: 'text',
        pinned: false,
        unread: 0,
        description: `Main chat for ${name}`,
      };
      const chSec = {
        id: `ch-${Date.now()}-sec`,
        serverId: srvId,
        name: secondSlug,
        kind: 'text',
        pinned: false,
        unread: 0,
        description: `${name} collaboration`,
      };
      const vc = {
        id: `vc-${Date.now()}`,
        serverId: srvId,
        name: voiceName,
        kind: 'voice',
        pinned: false,
        unread: 0,
        description: `Voice channel in ${name}`,
        activeSpeakers: [],
      };
      state.channels.push(chGen, chSec, vc);
      const initMsg = {
        id: `m-${Date.now()}`,
        channelId: chGen.id,
        senderId: ownerId,
        dateGroup: 'Today',
        time: formatTime(),
        text: `Created ${name}. Invite teammates or join the voice channel.`,
        reactions: [],
        pinned: false,
      };
      state.messagesMap[chGen.id] = [initMsg];
      state.messagesMap[chSec.id] = [];
      persist();

      return {
        server,
        channels: [chGen, chSec, vc],
        initialMessages: { [chGen.id]: [initMsg], [chSec.id]: [] },
      };
    },

    async getServerById(serverId) {
      return state.servers.find((s) => s.id === serverId) || null;
    },

    async getChannelById(channelId) {
      const ch = state.channels.find((c) => c.id === channelId);
      if (!ch) return null;
      const srv = state.servers.find((s) => s.id === ch.serverId);
      return {
        id: ch.id,
        serverId: ch.serverId,
        kind: ch.kind,
        dmUsers: Array.isArray(ch.dmUsers) ? ch.dmUsers : [],
        serverOwnerId: srv?.ownerId || null,
      };
    },

    async getOrCreateDm({ userAId, userBId, name }) {
      const pair = [userAId, userBId].sort();
      const id = `dm--${pair[0]}--${pair[1]}`;
      let ch = state.channels.find((c) => c.id === id);
      if (!ch) {
        ch = {
          id,
          serverId: 'home',
          name: name || 'Direct Message',
          kind: 'dm',
          pinned: false,
          unread: 0,
          description: 'Direct message',
          dmUsers: pair,
        };
        state.channels.push(ch);
        state.messagesMap[id] = [];
        persist();
      }
      return { ...ch };
    },

    async getMessageById(messageId) {
      for (const [cid, list] of Object.entries(state.messagesMap)) {
        const msg = list.find((m) => m.id === messageId);
        if (msg) return { id: msg.id, channelId: cid, senderId: msg.senderId };
      }
      return null;
    },

    async deleteServer(serverId) {
      state.servers = state.servers.filter((s) => s.id !== serverId);
      state.channels = state.channels.filter((c) => c.serverId !== serverId);
      persist();
    },

    async createChannel({ serverId, name, kind, description }) {
      const ch = {
        id: `${kind === 'voice' ? 'vc' : 'ch'}-${Date.now()}`,
        serverId,
        name,
        kind,
        pinned: false,
        unread: 0,
        description: description || '',
        activeSpeakers: kind === 'voice' ? [] : undefined,
      };
      state.channels.push(ch);
      if (kind === 'text') state.messagesMap[ch.id] = [];
      persist();
      return ch;
    },

    async deleteChannel(channelId) {
      state.channels = state.channels.filter((c) => c.id !== channelId);
      delete state.messagesMap[channelId];
      persist();
    },

    async togglePinChannel(channelId) {
      const ch = state.channels.find((c) => c.id === channelId);
      if (!ch) return null;
      ch.pinned = !ch.pinned;
      persist();
      return { id: ch.id, pinned: ch.pinned };
    },

    async createMessage({ id, channelId, senderId, text, replyTo, attachment }) {
      const msg = {
        id: id || `m-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        channelId,
        senderId,
        dateGroup: 'Today',
        time: formatTime(),
        text,
        replyTo: replyTo || undefined,
        attachment: attachment || undefined,
        reactions: [],
        pinned: false,
      };
      if (!state.messagesMap[channelId]) state.messagesMap[channelId] = [];
      state.messagesMap[channelId].push(msg);
      persist();
      return msg;
    },

    async deleteMessage(messageId) {
      for (const [cid, list] of Object.entries(state.messagesMap)) {
        const idx = list.findIndex((m) => m.id === messageId);
        if (idx >= 0) {
          list.splice(idx, 1);
          persist();
          return { id: messageId, channelId: cid };
        }
      }
      return null;
    },

    async toggleReaction({ messageId, key, label, userId }) {
      for (const [cid, list] of Object.entries(state.messagesMap)) {
        const msg = list.find((m) => m.id === messageId);
        if (msg) {
          const idx = msg.reactions.findIndex((r) => r.key === key);
          if (idx >= 0) {
            const curUsers = Array.isArray(msg.reactions[idx].users) ? msg.reactions[idx].users : [];
            const hasReacted = userId && curUsers.includes(userId);
            const nextUsers = hasReacted
              ? curUsers.filter((id) => id !== userId)
              : userId
              ? [...curUsers, userId]
              : curUsers;
            if (nextUsers.length === 0) msg.reactions.splice(idx, 1);
            else msg.reactions[idx] = { ...msg.reactions[idx], users: nextUsers, count: nextUsers.length };
          } else if (userId) {
            msg.reactions.push({ key, label: label || key, users: [userId], count: 1 });
          }
          persist();
          return { id: messageId, channelId: cid, reactions: msg.reactions };
        }
      }
      return null;
    },

    async sendFriendRequest({ requesterId, targetUserId }) {
      if (!Array.isArray(state.friendships)) state.friendships = [];
      const existing = state.friendships.find(
        (f) =>
          (f.requesterId === requesterId && f.addresseeId === targetUserId) ||
          (f.requesterId === targetUserId && f.addresseeId === requesterId)
      );
      if (existing) {
        if (existing.status === 'pending' && existing.requesterId === targetUserId) {
          existing.status = 'accepted';
          persist();
        }
        return existing;
      }
      const row = {
        id: `fr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        requesterId,
        addresseeId: targetUserId,
        status: 'pending',
      };
      state.friendships.push(row);
      persist();
      return row;
    },

    async respondFriendRequest({ requestId, userId, action }) {
      if (!Array.isArray(state.friendships)) state.friendships = [];
      const idx = state.friendships.findIndex((f) => f.id === requestId);
      if (idx < 0) return null;
      const row = state.friendships[idx];
      if (row.requesterId !== userId && row.addresseeId !== userId) return 'forbidden';
      if (action === 'accept') {
        if (row.addresseeId !== userId) return 'forbidden';
        row.status = 'accepted';
        persist();
        return { ...row, deleted: false };
      }
      state.friendships.splice(idx, 1);
      persist();
      return { ...row, deleted: true };
    },

    async removeFriend({ userId, targetUserId }) {
      if (!Array.isArray(state.friendships)) state.friendships = [];
      const idx = state.friendships.findIndex(
        (f) =>
          (f.requesterId === userId && f.addresseeId === targetUserId) ||
          (f.requesterId === targetUserId && f.addresseeId === userId)
      );
      if (idx < 0) return null;
      const [removed] = state.friendships.splice(idx, 1);
      persist();
      return removed;
    },

    async togglePinMessage(messageId) {
      for (const [cid, list] of Object.entries(state.messagesMap)) {
        const msg = list.find((m) => m.id === messageId);
        if (msg) {
          msg.pinned = !msg.pinned;
          persist();
          return { id: messageId, channelId: cid, pinned: msg.pinned };
        }
      }
      return null;
    },
  };
}
