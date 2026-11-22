export interface NotificationPreferences {
  enabled: boolean;
  doNotDisturb: boolean;
  messages: boolean;
  groups: boolean;
  mentions: boolean;
  calls: boolean;
  friendRequests: boolean;
  sound: boolean;
  showPreview: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  enabled: true,
  doNotDisturb: false,
  messages: true,
  groups: true,
  mentions: true,
  calls: true,
  friendRequests: true,
  sound: true,
  showPreview: false,
};

function storageKey(userId: number | null) {
  return `nexory-web-notifications:${userId ?? "guest"}`;
}

export function loadNotificationPreferences(userId: number | null): NotificationPreferences {
  const defaults = {
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    sound: typeof localStorage === "undefined" || localStorage.getItem("notification_sound_enabled") !== "false",
  };
  if (typeof localStorage === "undefined") return defaults;

  const stored = localStorage.getItem(storageKey(userId));
  if (!stored) return defaults;

  try {
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object") return defaults;
    const values = parsed as Partial<Record<keyof NotificationPreferences, unknown>>;
    const preferences = { ...defaults };
    for (const key of Object.keys(defaults) as (keyof NotificationPreferences)[]) {
      if (typeof values[key] === "boolean") {
        preferences[key] = values[key];
      }
    }
    return preferences;
  } catch (error) {
    console.warn("Could not read notification preferences", error);
    return defaults;
  }
}

export function hasSavedNotificationPreferences(userId: number | null): boolean {
  return typeof localStorage !== "undefined" && localStorage.getItem(storageKey(userId)) !== null;
}

export function saveNotificationPreferences(userId: number | null, preferences: NotificationPreferences) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(storageKey(userId), JSON.stringify(preferences));
  localStorage.setItem("notification_sound_enabled", preferences.sound ? "true" : "false");
}
