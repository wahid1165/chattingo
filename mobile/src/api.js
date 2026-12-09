import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const TOKEN_KEY = 'chattingo_mobile_token';
const URL_KEY = 'chattingo_mobile_api_url';

export function getDefaultApiUrl() {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  // Android emulator maps host localhost to 10.0.2.2
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000';
  }
  return 'http://localhost:4000';
}

export async function loadSession() {
  const [token, savedUrl] = await Promise.all([
    AsyncStorage.getItem(TOKEN_KEY),
    AsyncStorage.getItem(URL_KEY),
  ]);
  return {
    token: token || '',
    apiUrl: savedUrl || getDefaultApiUrl(),
  };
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
  createServer: (baseUrl, payload) =>
    apiRequest(baseUrl, '/api/servers', { method: 'POST', body: payload }),
  deleteServer: (baseUrl, id) =>
    apiRequest(baseUrl, `/api/servers/${id}`, { method: 'DELETE' }),
  createChannel: (baseUrl, payload) =>
    apiRequest(baseUrl, '/api/channels', { method: 'POST', body: payload }),
  deleteChannel: (baseUrl, id) =>
    apiRequest(baseUrl, `/api/channels/${id}`, { method: 'DELETE' }),
  deleteUser: (baseUrl, id) =>
    apiRequest(baseUrl, `/api/users/${id}`, { method: 'DELETE' }),
};
