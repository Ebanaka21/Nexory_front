// src/utils/auth.ts
import api, { getInMemoryToken, isTokenExpiredOrNearExpiry, refreshAccessToken, setAuthToken } from "../api/axios";
import { unsubscribePush } from '../api/push';
import type { User } from "../types/types";

let authCheckPromise: Promise<User | null> | null = null;
const TOKEN_STORAGE_MODE = import.meta.env.VITE_TOKEN_STORAGE || "hybrid";

function canUseLocalStorage() {
  return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

function shouldReadLegacyToken() {
  if (!canUseLocalStorage()) return false;
  if (TOKEN_STORAGE_MODE === "localStorage") return true;
  if (TOKEN_STORAGE_MODE === "hybrid") {
    return Boolean(localStorage.getItem("token") || localStorage.getItem("auth_hint"));
  }
  return false;
}

export async function checkAuth(): Promise<User | null> {
  if (authCheckPromise) {
    return authCheckPromise;
  }

  authCheckPromise = (async () => {
    let accessToken = getInMemoryToken();
    if (!accessToken && shouldReadLegacyToken()) {
      accessToken = localStorage.getItem("token");
    }

    if (!accessToken) {
      // Fallback for legacy non-HttpOnly access token cookie.
      accessToken = getCookie("access_token") || getCookie("token");
    }

    if (!accessToken) {
      // Access token can be restored using HttpOnly refresh cookie.
      accessToken = await refreshAccessToken();
    } else if (isTokenExpiredOrNearExpiry(accessToken)) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        accessToken = refreshed;
      }
    }

    if (!accessToken) {
      setAuthToken(null);
      return null;
    }

    try {
      setAuthToken(accessToken);
      const { data } = await api.get("/users/me");
      // API returns { success: true, user: { ... } }; extract the user object
      return (data?.user ?? data) as User;
    } catch {
      setAuthToken(null);
      return null;
    }
  })();

  try {
    return await authCheckPromise;
  } finally {
    authCheckPromise = null;
  }
}

async function cleanupWebPush(): Promise<void> {
  if (typeof window === "undefined") return;
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return;
    try {
      await unsubscribePush(subscription.endpoint);
    } catch {
      // ignore backend unsubscribe errors
    }
  } catch {
    // ignore push cleanup errors
  }
}

export async function logout() {
  // Prefer token-based logout; fallback to legacy endpoint.
  try {
    await api.post("/v2/logout");
  } catch {
    try {
      await api.post("/logout");
    } catch {
      // ignore network/backend logout errors, local cleanup still runs
    }
  }

  void cleanupWebPush();

  // РћС‡РёС‰Р°РµРј РІСЃРµ РґР°РЅРЅС‹Рµ Р°СѓС‚РµРЅС‚РёС„РёРєР°С†РёРё
  setAuthToken(null);
  if (canUseLocalStorage()) {
    localStorage.removeItem("token");
    localStorage.removeItem("auth_hint");
  }
  document.cookie = "token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
  document.cookie = "refresh_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
}
export function getCookie(name: string): string | null {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(';').shift() || null;
  return null;
}
