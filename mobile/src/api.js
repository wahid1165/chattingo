import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'chattingo_mobile_token';
const URL_KEY = 'chattingo_mobile_api_url';
const PREFS_KEY = 'chattingo_mobile_prefs';

export function getDefaultApiUrl() {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  return 'http://localhost:4000';
}

export async function loadSession() {
  const [token, savedUrl, rawPrefs] = await Promise.all([
    AsyncStorage.getItem(TOKEN_KEY),
    AsyncStorage.getItem(URL_KEY),
    AsyncStorage.getItem(PREFS_KEY),
  ]);
  let prefs = {
    theme: 'dark',
    lobbyTheme: 'midnight',
    lobbyThemeExplicit: false,
    reducedMotion: false,
    compactMode: false,
  };
  if (rawPrefs) {
    try {
      const parsed = JSON.parse(rawPrefs);
      prefs = { ...prefs, ...parsed };
      if (!parsed.lobbyThemeExplicit && prefs.lobbyTheme === 'studio') {
        prefs.lobbyTheme = 'midnight';
      }
    } catch {
      // ignore corrupted prefs
    }
  }
  const envUrl = getDefaultApiUrl();
  const isLocalhost = (u) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test((u || '').trim());
  const effectiveUrl =
    envUrl && !isLocalhost(envUrl)
      ? envUrl
      : savedUrl && !isLocalhost(savedUrl)
      ? savedUrl
      : envUrl;
  return {
    token: token || '',
    apiUrl: effectiveUrl,
    prefs,
  };
}

export async function savePrefs(prefs, userId) {
  const payload = JSON.stringify(prefs);
  await AsyncStorage.setItem(PREFS_KEY, payload);
  if (userId) {
    await AsyncStorage.setItem(`${PREFS_KEY}_${userId}`, payload);
  }
}

export async function loadUserPrefs(userId) {
  if (!userId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${PREFS_KEY}_${userId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function saveToken(token) {
  if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
  else await AsyncStorage.removeItem(TOKEN_KEY);
}

export async function saveApiUrl(url) {
  const clean = (url || '').trim().replace(/\/+$/, '');
  if (clean) await AsyncStorage.setItem(URL_KEY, clean);
  return clean || getDefaultApiUrl();
}

async function apiRequest(baseUrl, path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const authToken = token || (await AsyncStorage.getItem(TOKEN_KEY));
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const res = await fetch(`${baseUrl}${path}`, {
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

export const mobileApi = {
  register: (baseUrl, payload) =>
    apiRequest(baseUrl, '/api/auth/register', { method: 'POST', body: payload }),
  login: (baseUrl, payload) =>
    apiRequest(baseUrl, '/api/auth/login', { method: 'POST', body: payload }),
  guest: (baseUrl, payload) =>
    apiRequest(baseUrl, '/api/auth/guest', { method: 'POST', body: payload }),
  logout: (baseUrl) =>
    apiRequest(baseUrl, '/api/auth/logout', { method: 'POST' }),
  bootstrap: (baseUrl, token) =>
    apiRequest(baseUrl, '/api/bootstrap', { token }),
  voiceIce: (baseUrl) =>
    apiRequest(baseUrl, '/api/voice/ice'),
  updateProfile: (baseUrl, payload) =>
    apiRequest(baseUrl, '/api/users/me', { method: 'PATCH', body: payload }),
  createServer: (baseUrl, payload) =>
    apiRequest(baseUrl, '/api/servers', { method: 'POST', body: payload }),
  deleteServer: (baseUrl, id) =>
    apiRequest(baseUrl, `/api/servers/${id}`, { method: 'DELETE' }),
  createChannel: (baseUrl, payload) =>
    apiRequest(baseUrl, '/api/channels', { method: 'POST', body: payload }),
  deleteChannel: (baseUrl, id) =>
    apiRequest(baseUrl, `/api/channels/${id}`, { method: 'DELETE' }),
  togglePinChannel: (baseUrl, id) =>
    apiRequest(baseUrl, `/api/channels/${id}/pin`, { method: 'PATCH' }),
  createDm: (baseUrl, recipientId) =>
    apiRequest(baseUrl, '/api/dms', { method: 'POST', body: { recipientId } }),
  deleteDm: (baseUrl, channelId) =>
    apiRequest(baseUrl, `/api/dms/${channelId}`, { method: 'DELETE' }),
  sendFriendRequest: (baseUrl, targetUserId) =>
    apiRequest(baseUrl, '/api/friends/request', { method: 'POST', body: { targetUserId } }),
  respondFriendRequest: (baseUrl, requestId, action) =>
    apiRequest(baseUrl, '/api/friends/respond', { method: 'POST', body: { requestId, action } }),
  removeFriend: (baseUrl, userId) =>
    apiRequest(baseUrl, `/api/friends/${userId}`, { method: 'DELETE' }),
  deleteUser: (baseUrl, id) =>
    apiRequest(baseUrl, `/api/users/${id}`, { method: 'DELETE' }),
};
