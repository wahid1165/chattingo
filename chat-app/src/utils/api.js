export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

const TOKEN_KEY = 'chattingo_token';
const PREFS_KEY = 'chattingo_theme_prefs';
export const DEFAULT_PREFS = {
  theme: 'dark',
  lobbyTheme: 'midnight',
  reducedMotion: false,
  compactMode: false,
};

export function getStoredPrefs(userId) {
  let devicePrefs = {};
  let userPrefs = {};
  try {
    devicePrefs = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
  } catch {
    devicePrefs = {};
  }
  if (userId) {
    try {
      userPrefs = JSON.parse(localStorage.getItem(`${PREFS_KEY}_${userId}`) || '{}');
    } catch {
      userPrefs = {};
    }
  }
  return { ...DEFAULT_PREFS, ...devicePrefs, ...userPrefs };
}

export function saveStoredPrefs(userId, prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    if (userId) {
      localStorage.setItem(`${PREFS_KEY}_${userId}`, JSON.stringify(prefs));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const authToken = token ?? getStoredToken();
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function registerAccount({ name, email, password }) {
  return request('/api/auth/register', {
    method: 'POST',
    body: { name, email, password },
  });
}

export function loginAccount({ email, password }) {
  return request('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function guestJoin({ name }) {
  return request('/api/auth/guest', {
    method: 'POST',
    body: { name },
  });
}

export function fetchBootstrap(token) {
  return request('/api/bootstrap', { token });
}

export function fetchVoiceIce() {
  return request('/api/voice/ice');
}

export function apiCreateServer(payload) {
  return request('/api/servers', { method: 'POST', body: payload });
}

export function apiDeleteServer(serverId) {
  return request(`/api/servers/${serverId}`, { method: 'DELETE' });
}

export function apiCreateChannel(payload) {
  return request('/api/channels', { method: 'POST', body: payload });
}

export function apiDeleteChannel(channelId) {
  return request(`/api/channels/${channelId}`, { method: 'DELETE' });
}

export function apiTogglePinChannel(channelId) {
  return request(`/api/channels/${channelId}/pin`, { method: 'PATCH' });
}

export function apiLogout() {
  return request('/api/auth/logout', { method: 'POST' });
}

export function apiDeleteUser(userId) {
  return request(`/api/users/${userId}`, { method: 'DELETE' });
}

export function apiCreateDm(recipientId) {
  return request('/api/dms', { method: 'POST', body: { recipientId } });
}

export function apiDeleteDm(channelId) {
  return request(`/api/dms/${channelId}`, { method: 'DELETE' });
}

export function apiUpdateProfile(payload) {
  return request('/api/users/me', { method: 'PATCH', body: payload });
}

export function apiSendFriendRequest(targetUserId) {
  return request('/api/friends/request', { method: 'POST', body: { targetUserId } });
}

export function apiRespondFriendRequest(requestId, action) {
  return request('/api/friends/respond', { method: 'POST', body: { requestId, action } });
}

export function apiRemoveFriend(userId) {
  return request(`/api/friends/${userId}`, { method: 'DELETE' });
}
