// src/api/axios.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "/api";
const AUTH_URL = import.meta.env.VITE_AUTH_URL || "/auth-api/api";

// РљРµС€ РґР»СЏ API Р·Р°РїСЂРѕСЃРѕРІ
interface CacheEntry {
  data: unknown;
  timestamp: number;
}

const apiCache = new Map<string, CacheEntry>();
const CACHE_DURATION = 30000; // 30 СЃРµРєСѓРЅРґ
const REFRESH_SKEW_SECONDS = 30;

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Отдельный инстанс для go-auth (порт 8001) — login, register, refresh, QR
export const authApi = axios.create({
  baseURL: AUTH_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Имя устройства для серверного списка сессий.
// go-auth принимает X-Device-Name и использует его вместо парсинга User-Agent —
// так сессия не превращается в «Unknown Device», если UA не распознан.
export function resolveWebDeviceName(): string {
  if (typeof navigator === "undefined") return "Web";
  const ua = navigator.userAgent || "";
  let browser = "Браузер";
  if (/Edg\//.test(ua)) browser = "Edge";
  else if (/YaBrowser/i.test(ua)) browser = "Yandex Browser";
  else if (/Chrome/i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Firefox/i.test(ua)) browser = "Firefox";
  else if (/Safari/i.test(ua)) browser = "Safari";
  let os = "";
  if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad/i.test(ua)) os = "iOS";
  else if (/Linux/i.test(ua)) os = "Linux";
  return os ? `${browser} - ${os}` : browser;
}

authApi.defaults.headers.common["X-Device-Name"] = resolveWebDeviceName();

const TOKEN_STORAGE_MODE = import.meta.env.VITE_TOKEN_STORAGE || "hybrid";
let memoryToken: string | null = null;

function canUseLocalStorage() {
  return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

function shouldPersistToken() {
  return TOKEN_STORAGE_MODE === "localStorage";
}

function shouldUseLegacyToken() {
  if (!canUseLocalStorage()) return false;
  if (TOKEN_STORAGE_MODE === "localStorage") return true;
  if (TOKEN_STORAGE_MODE === "hybrid") {
    return Boolean(localStorage.getItem("token") || localStorage.getItem("auth_hint"));
  }
  return false;
}

export function getInMemoryToken() {
  return memoryToken;
}

export function setAuthToken(token: string | null) {
  if (memoryToken !== token) {
    apiCache.clear();
  }
  memoryToken = token;
  if (token) {
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    authApi.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    if (canUseLocalStorage() && shouldPersistToken()) {
      localStorage.setItem("token", token);
      localStorage.setItem("auth_hint", "1");
    } else if (canUseLocalStorage()) {
      localStorage.removeItem("token");
      localStorage.removeItem("auth_hint");
    }
  } else {
    delete api.defaults.headers.common["Authorization"];
    delete authApi.defaults.headers.common["Authorization"];
    if (canUseLocalStorage()) {
      localStorage.removeItem("token");
      localStorage.removeItem("auth_hint");
    }
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("nexory:token-updated", {
        detail: { token },
      })
    );
  }
}

function parseJwtExpiration(token: string): number | null {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    const exp = Number(payload?.exp);
    return Number.isFinite(exp) ? exp : null;
  } catch {
    return null;
  }
}

export function isTokenExpiredOrNearExpiry(token: string, skewSeconds: number = REFRESH_SKEW_SECONDS): boolean {
  const exp = parseJwtExpiration(token);
  if (!exp) {
    return false;
  }
  const now = Math.floor(Date.now() / 1000);
  return exp <= now + skewSeconds;
}

let refreshPromise: Promise<string | null> | null = null;

// Р¤СѓРЅРєС†РёСЏ РґР»СЏ РѕР±РЅРѕРІР»РµРЅРёСЏ access_token С‡РµСЂРµР· refresh_token
export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      // Refresh token is read from HttpOnly cookie by the backend (go-auth).
      const response = await authApi.post("/v2/refresh", {});

      const newAccessToken = response.data?.token || response.data?.access_token;
      if (newAccessToken) {
        console.log('Access token refreshed successfully');
        setAuthToken(newAccessToken);
        return newAccessToken;
      }

      console.warn('No token in refresh response');
      return null;
    } catch (error) {
      // Expected for guests / expired sessions: don't spam console.
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        if (status === 400 || status === 401) {
          return null;
        }
        if (status === 429) {
          // Rate limited — the session is still valid, just too many requests.
          // Return the existing token if it hasn't expired yet so user stays logged in.
          const existing = memoryToken;
          if (existing && !isTokenExpiredOrNearExpiry(existing, 0)) {
            return existing;
          }
          // Token already expired and we're rate-limited — nothing we can do.
          return null;
        }
      }
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      console.error('Failed to refresh access token', status ? `status=${status}` : '');
      return null;
    }
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

// РїСЂРё СЃС‚Р°СЂС‚Рµ РїСЂРёР»РѕР¶РµРЅРёСЏ вЂ” РїРѕРґСЃС‚Р°РІРёРј, РµСЃР»Рё РІ localStorage РµСЃС‚СЊ С‚РѕРєРµРЅ
const stored = canUseLocalStorage() && shouldUseLegacyToken() ? localStorage.getItem("token") : null;
if (stored) {
  memoryToken = stored;
  api.defaults.headers.common["Authorization"] = `Bearer ${stored}`;
  authApi.defaults.headers.common["Authorization"] = `Bearer ${stored}`;
}

// Проактивное обновление токена для idle-пользователей:
// каждые 60 секунд проверяем, истекает ли токен в ближайшие 5 минут.
// Обновляем только если вкладка активна (видима и имеет фокус), чтобы не
// слать лишние запросы к go-auth, когда пользователь не использует приложение.
const PROACTIVE_REFRESH_SKEW_SECONDS = 300; // 5 минут до истечения — обновляем
if (typeof window !== "undefined") {
  setInterval(() => {
    if (document.visibilityState !== "visible") return;
    const t = memoryToken;
    if (t && isTokenExpiredOrNearExpiry(t, PROACTIVE_REFRESH_SKEW_SECONDS)) {
      void refreshAccessToken();
    }
  }, 60_000);
}

// Р¤СѓРЅРєС†РёСЏ РґР»СЏ СЃРѕР·РґР°РЅРёСЏ РєР»СЋС‡Р° РєРµС€Р°
interface AxiosConfig {
  method?: string;
  url?: string;
  params?: Record<string, unknown>;
  data?: unknown;
  withCredentials?: boolean;
  headers?: {
    Authorization?: unknown;
    authorization?: unknown;
    get?: (name: string) => unknown;
  };
}

const getAuthorizationHeader = (config: AxiosConfig) => {
  const authorization =
    config.headers?.get?.("Authorization") ??
    config.headers?.Authorization ??
    config.headers?.authorization;
  return typeof authorization === "string" ? authorization : "";
};

const createCacheKey = (config: AxiosConfig) => {
  const authScope = getAuthorizationHeader(config) || "anonymous";
  return `${authScope}_${config.method?.toUpperCase()}_${config.url}_${JSON.stringify(config.params || {})}_${JSON.stringify(config.data || {})}`;
};

const shouldSkipCache = (url?: string, config?: AxiosConfig) => {
  if (!url) return true;
  return (
    url.includes('/messages') ||
    url.includes('/devices') ||
    url.includes('/health') ||
    url.includes('/v2/qr-login') ||
    url.includes('/qr-login') ||
    url.includes('/users/me') ||
    url.includes('/auth/me') ||
    url.includes('/notifications/preferences') ||
    (config?.withCredentials === true && !getAuthorizationHeader(config))
  );
};


// Р¤СѓРЅРєС†РёСЏ РґР»СЏ РїРѕР»СѓС‡РµРЅРёСЏ РґР°РЅРЅС‹С… РёР· РєРµС€Р°
const getCachedResponse = (key: string) => {
  const cached = apiCache.get(key);
  if (cached && (Date.now() - cached.timestamp) < CACHE_DURATION) {
    return cached.data;
  }
  return null;
};

// Р¤СѓРЅРєС†РёСЏ РґР»СЏ СѓСЃС‚Р°РЅРѕРІРєРё РґР°РЅРЅС‹С… РІ РєРµС€
const setCachedResponse = (key: string, data: unknown) => {
  apiCache.set(key, { data, timestamp: Date.now() });
};

// Request interceptor РґР»СЏ РєРµС€РёСЂРѕРІР°РЅРёСЏ GET Р·Р°РїСЂРѕСЃРѕРІ
api.interceptors.request.use(
  (config) => {
    // РўРѕР»СЊРєРѕ РґР»СЏ GET Р·Р°РїСЂРѕСЃРѕРІ РїСЂРёРјРµРЅСЏРµРј РєРµС€РёСЂРѕРІР°РЅРёРµ (РєСЂРѕРјРµ СЃРѕРѕР±С‰РµРЅРёР№ вЂ” РѕРЅРё РѕР±РЅРѕРІР»СЏСЋС‚СЃСЏ РІ СЂРµР°Р»С‚Р°Р№РјРµ)
    if (config.method?.toLowerCase() === 'get' && !shouldSkipCache(config.url, config)) {
      const cacheKey = createCacheKey(config);
      const cachedData = getCachedResponse(cacheKey);

      if (cachedData) {
        // Р’РѕР·РІСЂР°С‰Р°РµРј РєРµС€РёСЂРѕРІР°РЅРЅС‹Рµ РґР°РЅРЅС‹Рµ, РїСЂРµСЂС‹РІР°СЏ Р·Р°РїСЂРѕСЃ
        config.adapter = () => Promise.resolve({
          data: cachedData,
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          request: {}
        });
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor РґР»СЏ РєРµС€РёСЂРѕРІР°РЅРёСЏ GET РѕС‚РІРµС‚РѕРІ Рё РѕР±СЂР°Р±РѕС‚РєРё РѕС€РёР±РѕРє
api.interceptors.response.use(
  (response) => {
    const requestUrl = response.config.url || "";
    if (
      response.config.method?.toLowerCase() !== "get" &&
      (/\/users\/me(?:\/|$)/.test(requestUrl) || /\/auth\/profile$/.test(requestUrl))
    ) {
      apiCache.clear();
    }

    // РљРµС€РёСЂСѓРµРј СѓСЃРїРµС€РЅС‹Рµ GET РѕС‚РІРµС‚С‹ (РєСЂРѕРјРµ СЃРѕРѕР±С‰РµРЅРёР№)
    if (
      response.config.method?.toLowerCase() === 'get' &&
      !shouldSkipCache(response.config.url, response.config)
    ) {
      const cacheKey = createCacheKey(response.config);
      setCachedResponse(cacheKey, response.data);
    }

    return response;
  },
  async (error) => {
    const originalRequest = error?.config;

    // ? РџСЂРё 401 РѕС€РёР±РєРµ РїС‹С‚Р°РµРјСЃСЏ РѕР±РЅРѕРІРёС‚СЊ С‚РѕРєРµРЅ
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {

      // РќРµ РїС‹С‚Р°РµРјСЃСЏ РѕР±РЅРѕРІРёС‚СЊ С‚РѕРєРµРЅ РґР»СЏ СЃР°РјРёС… Р·Р°РїСЂРѕСЃРѕРІ РЅР° РѕР±РЅРѕРІР»РµРЅРёРµ
      if (originalRequest.url?.includes('/v2/refresh') || originalRequest.url?.includes('/login')) {
        console.log('Skipping token refresh for auth endpoints');
        setAuthToken(null);
        document.cookie = "token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
        return Promise.reject(error);
      }

      try {
        originalRequest._retry = true;
        const newToken = await refreshAccessToken();
        if (newToken) {
          // РџРѕРІС‚РѕСЂСЏРµРј РёСЃС…РѕРґРЅС‹Р№ Р·Р°РїСЂРѕСЃ СЃ РЅРѕРІС‹Рј С‚РѕРєРµРЅРѕРј
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        }

        // РќРµ СѓРґР°Р»РѕСЃСЊ РѕР±РЅРѕРІРёС‚СЊ - СЂР°Р·Р»РѕРіРёРЅРёРІР°РµРј
        setAuthToken(null);
        document.cookie = "token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }

    // РџСЂРѕРїСѓСЃРєР°РµРј 429 РѕС€РёР±РєРё (rate limit)
    if (error.response?.status === 429) {
      console.error('Rate limit exceeded (429)');
    }

    return Promise.reject(error);
  }
);

export default api;

