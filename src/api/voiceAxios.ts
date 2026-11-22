/**
 * Shared axios instance for rust-voice-engine (port 8090).
 *
 * Does NOT use withCredentials — the Rust backend returns
 * Access-Control-Allow-Origin: * which is incompatible with credentials mode.
 * Auth is handled via the Authorization header (JWT).
 */

import axios from 'axios';
import { getInMemoryToken, refreshAccessToken } from './axios';

export const VOICE_API_BASE = import.meta.env.VITE_VOICE_API_URL || '';

export const voiceApi = axios.create({
  baseURL: VOICE_API_BASE,
  withCredentials: false,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
voiceApi.interceptors.request.use((config) => {
  const token = getInMemoryToken();
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

// Auto-refresh on 401 (once per request)
voiceApi.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err?.config;
    if (err?.response?.status === 401 && original && !original._voiceRetry) {
      original._voiceRetry = true;
      const newToken = await refreshAccessToken().catch(() => null);
      if (newToken) {
        original.headers.set('Authorization', `Bearer ${newToken}`);
        return voiceApi(original);
      }
    }
    return Promise.reject(err);
  },
);
