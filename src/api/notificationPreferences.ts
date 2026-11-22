import api from "./axios";
import type { NotificationPreferences } from "../utils/notificationPreferences";

interface ApiNotificationPreferences {
  enabled: boolean;
  do_not_disturb: boolean;
  messages: boolean;
  groups: boolean;
  mentions: boolean;
  calls: boolean;
  friend_requests: boolean;
  sound: boolean;
  show_preview: boolean;
}

interface PreferencesResponse {
  preferences: NotificationPreferences;
  configured: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseApiPreferences(value: unknown): NotificationPreferences {
  if (!isRecord(value)) {
    throw new Error("Сервер вернул некорректные настройки уведомлений.");
  }

  const readBoolean = (key: keyof ApiNotificationPreferences): boolean => {
    const preference = value[key];
    if (typeof preference !== "boolean") {
      throw new Error("Сервер вернул неполные настройки уведомлений.");
    }
    return preference;
  };

  return {
    enabled: readBoolean("enabled"),
    doNotDisturb: readBoolean("do_not_disturb"),
    messages: readBoolean("messages"),
    groups: readBoolean("groups"),
    mentions: readBoolean("mentions"),
    calls: readBoolean("calls"),
    friendRequests: readBoolean("friend_requests"),
    sound: readBoolean("sound"),
    showPreview: readBoolean("show_preview"),
  };
}

function parsePreferencesResponse(value: unknown): PreferencesResponse {
  if (!isRecord(value)) {
    throw new Error("Сервер вернул некорректный ответ настроек уведомлений.");
  }
  if (typeof value.configured !== "boolean") {
    throw new Error("Сервер не сообщил состояние настроек уведомлений.");
  }
  return {
    preferences: parseApiPreferences(value.preferences),
    configured: value.configured,
  };
}

function toApiPreferences(preferences: NotificationPreferences): ApiNotificationPreferences {
  return {
    enabled: preferences.enabled,
    do_not_disturb: preferences.doNotDisturb,
    messages: preferences.messages,
    groups: preferences.groups,
    mentions: preferences.mentions,
    calls: preferences.calls,
    friend_requests: preferences.friendRequests,
    sound: preferences.sound,
    show_preview: preferences.showPreview,
  };
}

export async function fetchNotificationPreferences(): Promise<PreferencesResponse> {
  const { data } = await api.get("/notifications/preferences");
  return parsePreferencesResponse(data);
}

export async function updateNotificationPreferences(
  preferences: NotificationPreferences,
): Promise<NotificationPreferences> {
  const { data } = await api.put("/notifications/preferences", toApiPreferences(preferences));
  return parsePreferencesResponse(data).preferences;
}
