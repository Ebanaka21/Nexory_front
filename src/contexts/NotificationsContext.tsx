// src/contexts/NotificationsContext.tsx
import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useWebSocket } from '../hooks/useWebSocket';
import type { User } from '../types/types';
import { getPushPublicKey, subscribePush, unsubscribePush, type PushSubscriptionPayload } from '../api/push';
import { getInMemoryToken } from '../api/axios';
import {
  fetchNotificationPreferences,
  updateNotificationPreferences as persistNotificationPreferences,
} from '../api/notificationPreferences';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  hasSavedNotificationPreferences,
  loadNotificationPreferences,
  saveNotificationPreferences as cacheNotificationPreferences,
  type NotificationPreferences,
} from '../utils/notificationPreferences';

export interface Notification {
  id: string;
  type: 'message' | 'group_message' | 'friend_request' | 'mention' | 'call' | 'server_invite' | 'system';
  title: string;
  body: string;
  avatar?: string;
  url?: string;
  timestamp: string;
  read: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data?: any;
}

type AddNotificationInput = Omit<Notification, 'id' | 'timestamp' | 'read'> & {
  webPushExpected?: boolean;
};

interface NotificationsContextType {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (notification: AddNotificationInput) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotification: (id: string) => void;
  clearAll: () => void;
  requestPermission: () => Promise<boolean>;
  hasPermission: boolean;
  setActiveConversationId: (id: number | null) => void;
  notificationPreferences: NotificationPreferences;
  notificationPreferencesLoading: boolean;
  notificationPreferencesError: string | null;
  refreshNotificationPreferences: () => Promise<void>;
  saveNotificationPreferences: (preferences: NotificationPreferences) => Promise<void>;
}

const NotificationsContext = createContext<NotificationsContextType | null>(null);

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationsProvider');
  }
  return context;
}

interface NotificationsProviderProps {
  children: ReactNode;
  userId: number | null;
}

function urlBase64ToArrayBuffer(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray.buffer;
}

function mapBrowserSubscription(subscription: globalThis.PushSubscription): PushSubscriptionPayload | null {
  const serialized = subscription.toJSON();
  const endpoint = serialized.endpoint || subscription.endpoint;
  const p256dh = serialized.keys?.p256dh;
  const auth = serialized.keys?.auth;

  if (!endpoint || !p256dh || !auth) {
    return null;
  }

  return {
    endpoint,
    expirationTime: serialized.expirationTime ?? null,
    keys: {
      p256dh,
      auth
    }
  };
}

export function NotificationsProvider({ children, userId }: NotificationsProviderProps) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [hasPermission, setHasPermission] = useState(false);
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences>(
    () => loadNotificationPreferences(userId),
  );
  const [notificationPreferencesLoading, setNotificationPreferencesLoading] = useState(Boolean(userId));
  const [notificationPreferencesError, setNotificationPreferencesError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const notificationPreferencesRef = useRef(notificationPreferences);
  const notificationPreferencesReadyRef = useRef(!userId);
  const activeConversationIdRef = useRef<number | null>(null);
  const pushSyncInFlightRef = useRef<boolean>(false);
  const pushReadyRef = useRef<boolean>(false);

  const setActiveConversationId = useCallback((id: number | null) => {
    activeConversationIdRef.current = id;
  }, []);

  const refreshNotificationPreferences = useCallback(async () => {
    if (!userId) {
      const defaults = loadNotificationPreferences(null);
      notificationPreferencesRef.current = defaults;
      notificationPreferencesReadyRef.current = true;
      setNotificationPreferences(defaults);
      setNotificationPreferencesError(null);
      setNotificationPreferencesLoading(false);
      return;
    }

    notificationPreferencesReadyRef.current = false;
    setNotificationPreferencesLoading(true);
    setNotificationPreferencesError(null);
    try {
      const response = await fetchNotificationPreferences();
      let preferences = response.preferences;
      if (!response.configured && hasSavedNotificationPreferences(userId)) {
        const localPreferences = loadNotificationPreferences(userId);
        localPreferences.sound = response.preferences.sound;
        preferences = await persistNotificationPreferences(localPreferences);
      }

      cacheNotificationPreferences(userId, preferences);
      notificationPreferencesRef.current = preferences;
      notificationPreferencesReadyRef.current = true;
      setNotificationPreferences(preferences);
    } catch (error) {
      setNotificationPreferencesError(
        error instanceof Error ? error.message : 'Не удалось обновить настройки уведомлений.',
      );
      throw error;
    } finally {
      setNotificationPreferencesLoading(false);
    }
  }, [userId]);

  const saveNotificationPreferences = useCallback(async (preferences: NotificationPreferences) => {
    if (!userId) {
      throw new Error('Войдите в аккаунт, чтобы сохранить настройки уведомлений.');
    }

    const savedPreferences = await persistNotificationPreferences(preferences);
    cacheNotificationPreferences(userId, savedPreferences);
    notificationPreferencesRef.current = savedPreferences;
    notificationPreferencesReadyRef.current = true;
    setNotificationPreferences(savedPreferences);
    setNotificationPreferencesError(null);
  }, [userId]);

  useEffect(() => {
    notificationPreferencesRef.current = notificationPreferences;
  }, [notificationPreferences]);

  useEffect(() => {
    let active = true;
    void refreshNotificationPreferences().catch((error: unknown) => {
      if (!active) return;
      console.error('Failed to load notification preferences:', error);
      const cachedPreferences = loadNotificationPreferences(userId);
      notificationPreferencesRef.current = cachedPreferences;
      setNotificationPreferences(cachedPreferences);
      setNotificationPreferencesError(
        error instanceof Error ? error.message : 'Не удалось загрузить настройки уведомлений.',
      );
    });

    return () => {
      active = false;
    };
  }, [refreshNotificationPreferences, userId]);

  useEffect(() => {
    if (!userId) return;
    const storageKey = `nexory-web-notifications:${userId}`;
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== storageKey) return;
      const cachedPreferences = loadNotificationPreferences(userId);
      notificationPreferencesRef.current = cachedPreferences;
      setNotificationPreferences(cachedPreferences);
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      pushReadyRef.current = false;
      setNotifications([]);
      notificationPreferencesReadyRef.current = true;
      setNotificationPreferences(DEFAULT_NOTIFICATION_PREFERENCES);
    }
  }, [userId]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    let cancelled = false;
    const sendUserToWorker = async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        if (cancelled) return;
        const target = registration.active || navigator.serviceWorker.controller;
        target?.postMessage({ type: 'SW_SET_USER', userId: userId ?? null });
      } catch {
        // ignore service worker messaging failures
      }
    };

    const handleControllerChange = () => {
      void sendUserToWorker();
    };

    void sendUserToWorker();
    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, [userId]);

  useEffect(() => {
    if (userId) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;

    let active = true;
    const cleanup = async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (!active || !subscription) return;
        // Only call the backend if we have an auth token — avoids 401 on startup.
        if (getInMemoryToken()) {
          try {
            await unsubscribePush(subscription.endpoint);
          } catch {
            // ignore backend unsubscribe errors
          }
        }
      } catch {
        // ignore cleanup errors
      }
    };

    void cleanup();
    return () => {
      active = false;
    };
  }, [userId]);

  // Создаём объект user для WebSocket
  const wsUser: User | null = userId ? { id: userId, username: '' } as User : null;
  const { subscribe } = useWebSocket(wsUser);

  // Проверяем разрешение на уведомления
  useEffect(() => {
    if ('Notification' in window) {
      setHasPermission(Notification.permission === 'granted');
    }
  }, []);

  // Инициализируем звук уведомления
  useEffect(() => {
    audioRef.current = new Audio('/notification.mp3');
    audioRef.current.volume = 0.5;
  }, []);

  const playNotificationSound = useCallback(() => {
    if (
      typeof localStorage !== 'undefined' &&
      localStorage.getItem('notification_sound_enabled') === 'false'
    ) return;
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    }
  }, []);

  const showBrowserNotification = useCallback((notification: Notification) => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') return;
    if (!hasPermission || !('Notification' in window)) return;
    const preferences = notificationPreferencesRef.current;
    if (!preferences.enabled || preferences.doNotDisturb) return;

    try {
      const browserNotif = new window.Notification(notification.title, {
        body: notification.body,
        icon: notification.avatar || '/logo.svg',
        badge: '/logo.svg',
        tag: notification.id,
        requireInteraction: false
      });

      browserNotif.onclick = () => {
        window.focus();
        if (notification.url) {
          window.location.href = notification.url;
        }
        browserNotif.close();
      };

      setTimeout(() => browserNotif.close(), 5000);
    } catch (error) {
      console.error('Error showing browser notification:', error);
    }
  }, [hasPermission]);

  const ensurePushSubscription = useCallback(async () => {
    if (!userId) return;
    if (!hasPermission || Notification.permission !== 'granted') return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    if (pushSyncInFlightRef.current) return;

    pushSyncInFlightRef.current = true;
    try {
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        const publicKey = await getPushPublicKey();
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToArrayBuffer(publicKey)
        });
      }

      const payload = mapBrowserSubscription(subscription);
      if (!payload) {
        throw new Error('Push subscription keys are missing');
      }

      await subscribePush(payload);
      pushReadyRef.current = true;
    } catch (error) {
      pushReadyRef.current = false;
      console.error('Failed to sync push subscription:', error);
    } finally {
      pushSyncInFlightRef.current = false;
    }
  }, [hasPermission, userId]);

  const addNotification = useCallback((input: AddNotificationInput) => {
    if (!notificationPreferencesReadyRef.current) return;
    const { webPushExpected = false, ...notif } = input;
    const preferences = notificationPreferencesRef.current;
    const isGroupMessage = notif.type === 'group_message' ||
      (notif.type === 'mention' && notif.data?.conversation_type === 'group');
    const isMuted = Boolean(notif.data?.is_muted);
    const categoryEnabled: Record<Notification['type'], boolean> = {
      message: preferences.messages,
      group_message: preferences.groups,
      friend_request: preferences.friendRequests,
      mention: preferences.mentions && (!isGroupMessage || preferences.groups),
      call: preferences.calls,
      server_invite: false,
      system: true,
    };
    if (
      !preferences.enabled ||
      preferences.doNotDisturb ||
      isMuted ||
      !categoryEnabled[notif.type]
    ) return;

    const genericNotification: Record<Notification['type'], { title: string; body: string }> = {
      message: { title: 'Новое сообщение', body: 'Откройте Nexory, чтобы посмотреть' },
      group_message: { title: 'Новое сообщение в группе', body: 'Откройте Nexory, чтобы посмотреть' },
      friend_request: { title: 'Запрос в друзья', body: 'У вас новый запрос в друзья' },
      mention: { title: 'Упоминание', body: 'Вас упомянули в группе' },
      call: { title: 'Входящий звонок', body: 'Откройте Nexory, чтобы ответить' },
      server_invite: { title: 'Приглашение', body: 'У вас новое приглашение' },
      system: { title: 'Nexory', body: 'Новое уведомление' },
    };
    const safeText = genericNotification[notif.type];

    const notification: Notification = {
      ...notif,
      title: preferences.showPreview ? notif.title : safeText.title,
      body: preferences.showPreview ? notif.body : safeText.body,
      id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString(),
      read: false
    };

    setNotifications(prev => [notification, ...prev].slice(0, 50));
    playNotificationSound();
    if (!webPushExpected || !pushReadyRef.current) {
      showBrowserNotification(notification);
    }
  }, [playNotificationSound, showBrowserNotification]);

  // WebSocket подписки для real-time уведомлений
  useEffect(() => {
    if (!subscribe || !userId) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const buildMessageBody = (data: any): string => {
      const text = typeof data?.message === 'string' ? data.message.trim() : '';
      if (text) return text;

      const type = typeof data?.type === 'string' ? data.type : '';
      if (type === 'voice') return 'Голосовое сообщение';
      if (type === 'image') return 'Фотография';
      if (type === 'video') return 'Видео';
      if (type === 'audio') return 'Аудиосообщение';

      const attachment = data?.attachment;
      if (typeof attachment === 'string' && attachment.trim()) {
        try {
          const parsed = JSON.parse(attachment);
          const first = Array.isArray(parsed) ? parsed[0] : parsed;
          const mime = typeof first?.mime === 'string' ? first.mime : '';
          if (mime.startsWith('image/')) return 'Фотография';
          if (mime.startsWith('video/')) return 'Видео';
          if (mime.startsWith('audio/')) return 'Аудиосообщение';
          return 'Файл';
        } catch {
          if (/\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(attachment)) return 'Фотография';
          if (/\.(mp4|webm|mov|mkv|avi)$/i.test(attachment)) return 'Видео';
          if (/\.(mp3|wav|ogg|aac|m4a|flac|webm)$/i.test(attachment)) return 'Аудиосообщение';
          return 'Файл';
        }
      }

      return 'Новое сообщение';
    };

    // Уведомление о новом сообщении (когда пользователь не в этом диалоге)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubMessage = subscribe('message:new', (data: any) => {
      const conversationId = Number(data.conversation_id || 0);
      const senderId = Number(data.user_id || 0);

      if (senderId > 0 && senderId === userId) return;
      if (data.type === 'call') return;

      // Не показываем уведомление для активного диалога
      if (activeConversationIdRef.current === conversationId) return;

      const conversationType = data.conversation_type === 'group' ? 'group' : 'direct';
      const isMention = data.is_mention === true;

      addNotification({
        type: isMention ? 'mention' : conversationType === 'group' ? 'group_message' : 'message',
        title: `Новое сообщение от ${data.user?.username || 'Пользователь'}`,
        body: buildMessageBody(data),
        avatar: data.user?.avatar as string | undefined,
        url: `/dialogs?conversation=${conversationId}`,
        data: {
          conversation_id: conversationId,
          conversation_type: conversationType,
          is_muted: data.is_muted === true,
        },
        webPushExpected: true,
      });
    });

    // Уведомление о запросе в друзья
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubFriendRequest = subscribe('friend:request_received', (data: any) => {
      addNotification({
        type: 'friend_request',
        title: 'Запрос в друзья',
        body: `${data.fromUser?.username || 'Пользователь'} хочет добавить вас в друзья`,
      });
    });

    // Уведомление о принятии запроса
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubFriendAccepted = subscribe('friend:request_accepted', (data: any) => {
      addNotification({
        type: 'friend_request',
        title: 'Запрос принят',
        body: `${data.acceptedBy?.username || 'Пользователь'} принял ваш запрос в друзья`,
      });
    });

    const unsubIncomingCall = subscribe('call:incoming', (data) => {
      const conversationId = Number(data.conversation_id || 0);
      addNotification({
        type: 'call',
        title: `Входящий звонок от ${data.caller?.username || 'Пользователь'}`,
        body: 'Нажмите, чтобы открыть диалог',
        avatar: data.caller?.avatar || undefined,
        url: conversationId > 0 ? `/dialogs?conversation=${conversationId}` : undefined,
        data: { conversation_id: conversationId },
      });
    });

    const unsubPreferencesUpdated = subscribe('notifications:preferences_updated', () => {
      const previousPreferences = notificationPreferencesRef.current;
      void refreshNotificationPreferences().catch((error: unknown) => {
        console.error('Failed to refresh notification preferences:', error);
        notificationPreferencesRef.current = previousPreferences;
        setNotificationPreferencesError(
          error instanceof Error ? error.message : 'Не удалось обновить настройки уведомлений.',
        );
      });
    });

    return () => {
      unsubMessage?.();
      unsubFriendRequest?.();
      unsubFriendAccepted?.();
      unsubIncomingCall?.();
      unsubPreferencesUpdated?.();
    };
  }, [subscribe, userId, addNotification, refreshNotificationPreferences]);

  useEffect(() => {
    if (!userId || !hasPermission) return;
    void ensurePushSubscription();
  }, [userId, hasPermission, ensurePushSubscription]);

  useEffect(() => {
    if (!userId || !hasPermission) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;

    const handleFocus = () => {
      void ensurePushSubscription();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void ensurePushSubscription();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [userId, hasPermission, ensurePushSubscription]);

  const markAsRead = useCallback((id: string) => {
    setNotifications(prev =>
      prev.map(n => n.id === id ? { ...n, read: true } : n)
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  }, []);

  const clearNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

  const requestPermission = useCallback(async () => {
    if (!('Notification' in window)) {
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      const granted = permission === 'granted';
      setHasPermission(granted);
      if (granted) {
        await ensurePushSubscription();
      }
      return granted;
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return false;
    }
  }, [ensurePushSubscription]);

  useEffect(() => {
    if (!userId || !('Notification' in window)) return;
    if (Notification.permission !== 'default') return;

    const storageKey = 'nexory_push_permission_prompted';
    if (sessionStorage.getItem(storageKey) === '1') return;

    sessionStorage.setItem(storageKey, '1');
    void requestPermission();
  }, [userId, requestPermission]);

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <NotificationsContext.Provider
      value={{
        notifications,
        unreadCount,
        addNotification,
        markAsRead,
        markAllAsRead,
        clearNotification,
        clearAll,
        requestPermission,
        hasPermission,
        setActiveConversationId,
        notificationPreferences,
        notificationPreferencesLoading,
        notificationPreferencesError,
        refreshNotificationPreferences,
        saveNotificationPreferences,
      }}
    >
      {children}
    </NotificationsContext.Provider>
  );
}
