import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import api, { getInMemoryToken } from '../api/axios';
import { useWebSocket } from '../hooks/useWebSocket';

export interface Friend {
  id: number;
  username: string;
  display_name?: string;
  status: "online" | "offline" | "away";
  avatar?: string;
  last_seen_at?: string;
  custom_status?: string;
  note?: string;
  custom_name?: string;
}

interface FriendApiResponse {
  id: number;
  username: string;
  display_name?: string;
  status?: string;
  avatar?: string;
  last_seen_at?: string;
  custom_status?: string;
}

interface FriendsContextType {
  friends: Friend[];
  loadingFriends: boolean;
  refreshFriends: () => Promise<void>;
  addToFavorites: (username: string) => Promise<void>;
  removeFriend: (friendId: number) => Promise<void>;
  blockFriend: (friendId: number) => Promise<void>;
  renameFriend: (friendId: number, newName: string) => void;
  friendCustomNames: Record<number, string>;
  setFriendCustomNames: React.Dispatch<React.SetStateAction<Record<number, string>>>;
}

const FriendsContext = createContext<FriendsContextType | undefined>(undefined);

export const useFriends = () => {
  const context = useContext(FriendsContext);
  if (!context) {
    throw new Error('useFriends must be used within a FriendsProvider');
  }
  return context;
};

interface FriendsProviderProps {
  children: ReactNode;
  user: { id: number; username: string } | null;
}

export const FriendsProvider: React.FC<FriendsProviderProps> = ({ children, user }) => {
  const { subscribe } = useWebSocket(user);
  const userId = user?.id ?? null;

  const [friends, setFriends] = useState<Friend[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(true);
  const [friendCustomNames, setFriendCustomNames] = useState<Record<number, string>>({});

  const cacheRef = useRef<{
    friends: { data: Friend[]; timestamp: number } | null;
  }>({
    friends: null
  });

  const CACHE_DURATION = 5000;
  const customNamesRef = useRef<Record<number, string>>({});
  const refreshInFlightRef = useRef(false);
  const lastRefreshAtRef = useRef(0);

  useEffect(() => {
    const savedNames = localStorage.getItem('friendCustomNames');
    if (savedNames) {
      const parsed = JSON.parse(savedNames);
      setFriendCustomNames(parsed);
      customNamesRef.current = parsed;
    }
  }, []);

  // Синхронизируем ref с state
  useEffect(() => {
    customNamesRef.current = friendCustomNames;
  }, [friendCustomNames]);

  const loadAllUserData = useCallback(async () => {
    const token = getInMemoryToken();
    if (!token || !userId) {
      setLoadingFriends(false);
      return;
    }

    const now = Date.now();

    // Загрузка друзей (избранных)
    if (cacheRef.current.friends && (now - cacheRef.current.friends.timestamp) < CACHE_DURATION) {
      setFriends(cacheRef.current.friends.data);
      setLoadingFriends(false);
    } else {
      try {
        const response = await api.get('/friends/all');
        if (response.data.success && response.data.data) {
          const names = customNamesRef.current;
          const friendsData = response.data.data.friends.map((friend: FriendApiResponse) => ({
            id: friend.id,
            username: friend.username,
            display_name: friend.display_name || friend.username,
            status: (friend.status as "online" | "offline" | "away") || 'offline',
            avatar: friend.avatar,
            last_seen_at: friend.last_seen_at,
            custom_status: friend.custom_status,
            note: 'Избранное',
            custom_name: names[friend.id] || undefined
          }));

          // Убираем дубликаты по ID
          const uniqueFriendsData = friendsData.filter((friend: Friend, index: number, self: Friend[]) =>
            index === self.findIndex((f: Friend) => f.id === friend.id)
          );

          setFriends(uniqueFriendsData);
          cacheRef.current.friends = { data: uniqueFriendsData, timestamp: now };
        }
      } catch (error) {
        console.error('Failed to load friends:', error);
      } finally {
        setLoadingFriends(false);
      }
    }
  }, [userId]);

  useEffect(() => {
    console.log('FriendsProvider: user changed to', userId);

    if (!userId) {
      setFriends([]);
      setLoadingFriends(true);
      cacheRef.current = { friends: null };
      return;
    }

    loadAllUserData();
  }, [userId, loadAllUserData]);

  // WebSocket события
  useEffect(() => {
    if (!userId || !subscribe) return;

    console.log('Setting up WebSocket subscriptions');

    const unsubscribeFriendRemoved = subscribe('friend:removed', (data) => {
      console.log('WS: friend:removed', data);
      cacheRef.current.friends = null;
      loadAllUserData();
    });

    const unsubscribeProfileUpdated = subscribe('user:profile_updated', () => {
      cacheRef.current.friends = null;
      loadAllUserData();
    });

    const applyStatusUpdate = (data: unknown) => {
      const payload = (data && typeof data === 'object') ? (data as Record<string, unknown>) : {};
      const userId = Number(payload.userId ?? payload.user_id ?? payload.id ?? 0);
      const rawStatus = String(payload.status || 'offline');
      const status: "online" | "offline" | "away" =
        rawStatus === 'online' || rawStatus === 'offline' || rawStatus === 'away'
          ? rawStatus
          : 'away';
      const lastSeenAt = typeof payload.last_seen_at === 'string' ? payload.last_seen_at : undefined;
      setFriends(prev => prev.map(friend =>
        friend.id === userId
          ? {
              ...friend,
              status,
              last_seen_at: status === 'online'
                ? undefined
                : status === 'offline'
                  ? lastSeenAt
                  : (lastSeenAt || friend.last_seen_at),
            }
          : friend
      ));
    };

    const unsubscribeUserStatusChanged = subscribe('user:status_changed', (data) => {
      console.log('WS: user:status_changed', data);
      applyStatusUpdate(data);
    });

    const unsubscribeFriendStatusChanged = subscribe('friend_status_changed', (data) => {
      console.log('WS: friend_status_changed', data);
      applyStatusUpdate(data);
    });

    const unsubscribeUserOnline = subscribe('user:online', (data) => {
      console.log('WS: user:online', data);
      const payload = (data && typeof data === 'object') ? (data as Record<string, unknown>) : {};
      const userId = Number(payload.userId ?? payload.user_id ?? payload.id ?? data ?? 0);
      setFriends(prev => prev.map(friend =>
        friend.id === userId
          ? { ...friend, status: 'online' as const, last_seen_at: undefined }
          : friend
      ));
    });

    const unsubscribeUserOffline = subscribe('user:offline', (data) => {
      console.log('WS: user:offline', data);
      const payload = (data && typeof data === 'object') ? (data as Record<string, unknown>) : {};
      const userId = Number(payload.userId ?? payload.user_id ?? payload.id ?? data ?? 0);
      const lastSeenAt = typeof payload.last_seen_at === 'string' ? payload.last_seen_at : undefined;
      setFriends(prev => prev.map(friend =>
        friend.id === userId
          ? { ...friend, status: 'offline' as const, last_seen_at: lastSeenAt }
          : friend
      ));
    });

    return () => {
      unsubscribeFriendRemoved?.();
      unsubscribeProfileUpdated?.();
      unsubscribeUserStatusChanged?.();
      unsubscribeFriendStatusChanged?.();
      unsubscribeUserOnline?.();
      unsubscribeUserOffline?.();
    };
  }, [userId, subscribe, loadAllUserData]);

  useEffect(() => {
    if (!userId) return;

    const refresh = () => {
      const now = Date.now();
      if (refreshInFlightRef.current) return;
      if (now - lastRefreshAtRef.current < 15000) return;
      refreshInFlightRef.current = true;
      lastRefreshAtRef.current = now;
      cacheRef.current.friends = null;
      loadAllUserData().finally(() => {
        refreshInFlightRef.current = false;
      });
    };

    const intervalId = window.setInterval(() => {
      if (document.hidden) return;
      refresh();
    }, 60000);

    const handleFocus = () => refresh();
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        refresh();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [userId, loadAllUserData]);

  const addToFavorites = useCallback(async (username: string) => {
    try {
      const response = await api.post('/friends/send', { username });

      if (response.data.success && response.data.friend) {
        const newFriend: Friend = {
          id: response.data.friend.id,
          username: response.data.friend.username,
          display_name: response.data.friend.display_name || response.data.friend.username,
            status: (response.data.friend.status as "online" | "offline" | "away") || 'offline',
          note: 'Избранное',
        };

        // Оптимистичное обновление — сразу добавляем в список
        setFriends(prev => {
          if (prev.some(f => f.id === newFriend.id)) return prev;
          const updated = [...prev, newFriend];
          cacheRef.current.friends = { data: updated, timestamp: Date.now() };
          return updated;
        });
      } else if (!response.data.success) {
        throw new Error(response.data.message || 'Ошибка добавления в избранное');
      }
    } catch (error) {
      console.error('Failed to add to favorites:', error);
      throw error;
    }
  }, []);

  const removeFriend = useCallback(async (friendId: number) => {
    await api.post('/friends/remove', { friend_id: friendId });
    // Сбрасываем кеш чтобы loadAllUserData не восстановил удалённого друга
    cacheRef.current.friends = null;
    setFriends(prev => prev.filter(f => f.id !== friendId));
    setFriendCustomNames(prev => {
      const newNames = { ...prev };
      delete newNames[friendId];
      localStorage.setItem('friendCustomNames', JSON.stringify(newNames));
      return newNames;
    });
  }, []);

  const blockFriend = useCallback(async (friendId: number) => {
    await api.post('/friends/block', { user_id: friendId });
    cacheRef.current.friends = null;
    setFriends(prev => prev.filter(f => f.id !== friendId));
    setFriendCustomNames(prev => {
      const newNames = { ...prev };
      delete newNames[friendId];
      localStorage.setItem('friendCustomNames', JSON.stringify(newNames));
      return newNames;
    });
  }, []);

  const renameFriend = useCallback((friendId: number, newName: string) => {
    const trimmedName = newName.trim();
    setFriendCustomNames(prev => {
      const newNames = { ...prev, [friendId]: trimmedName };
      localStorage.setItem('friendCustomNames', JSON.stringify(newNames));
      return newNames;
    });
    setFriends(prev => prev.map(f =>
      f.id === friendId ? { ...f, custom_name: trimmedName } : f
    ));
  }, []);

  const refreshFriends = useCallback(async () => {
    cacheRef.current.friends = null;
    await loadAllUserData();
  }, [loadAllUserData]);

  const value: FriendsContextType = useMemo(() => ({
    friends,
    loadingFriends,
    refreshFriends,
    addToFavorites,
    removeFriend,
    blockFriend,
    renameFriend,
    friendCustomNames,
    setFriendCustomNames
  }), [
    friends,
    loadingFriends,
    refreshFriends,
    addToFavorites,
    removeFriend,
    blockFriend,
    renameFriend,
    friendCustomNames,
    setFriendCustomNames
  ]);

  return (
    <FriendsContext.Provider value={value}>
      {children}
    </FriendsContext.Provider>
  );
};
