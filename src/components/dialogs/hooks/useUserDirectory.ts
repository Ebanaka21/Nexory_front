import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Friend } from '../../../contexts/FriendsContext';
import type { UserDirectoryEntry } from '../dialogs.types';

type SubscribeFn = (
  event: 'user:status_changed' | 'friend_status_changed' | 'user:online' | 'user:offline',
  callback: (payload: unknown) => void,
) => (() => void) | void;

interface UseUserDirectoryParams {
  friends: Friend[];
  subscribe: SubscribeFn;
}

export function useUserDirectory({ friends, subscribe }: UseUserDirectoryParams) {
  const [userDirectory, setUserDirectory] = useState<Record<number, UserDirectoryEntry>>({});

  useEffect(() => {
    setUserDirectory(prev => {
      let changed = false;
      const next = { ...prev };

      for (const friend of friends) {
        const current = next[friend.id];
        const displayName = friend.display_name || friend.username;
        if (
          !current ||
          current.username !== friend.username ||
          current.display_name !== displayName ||
          current.avatar !== friend.avatar ||
          current.status !== friend.status ||
          current.last_seen_at !== friend.last_seen_at
        ) {
          next[friend.id] = {
            id: friend.id,
            username: friend.username,
            display_name: displayName,
            avatar: friend.avatar,
            status: friend.status,
            last_seen_at: friend.last_seen_at,
          };
          changed = true;
        }
      }

      return changed ? next : prev;
    });
  }, [friends]);

  useEffect(() => {
    const parsePresencePayload = (
      data: unknown,
      fallbackStatus?: UserDirectoryEntry['status'],
    ): { userId: number; status?: UserDirectoryEntry['status']; lastSeenAt?: string } | null => {
      const payload = (data && typeof data === 'object') ? (data as Record<string, unknown>) : {};
      const userId = Number(payload.userId ?? payload.user_id ?? payload.id ?? data ?? 0);
      if (!Number.isFinite(userId) || userId <= 0) return null;

      const rawStatus = typeof payload.status === 'string' ? payload.status : fallbackStatus;
      const normalizedStatus: UserDirectoryEntry['status'] =
        rawStatus === 'online' || rawStatus === 'offline' || rawStatus === 'away' || rawStatus === 'busy'
          ? rawStatus
          : undefined;
      const lastSeenAt = typeof payload.last_seen_at === 'string' ? payload.last_seen_at : undefined;

      return { userId, status: normalizedStatus, lastSeenAt };
    };

    const applyPresenceUpdate = (data: unknown, fallbackStatus?: UserDirectoryEntry['status']) => {
      const parsed = parsePresencePayload(data, fallbackStatus);
      if (!parsed) return;

      setUserDirectory(prev => {
        const current = prev[parsed.userId];
        const nextStatus = parsed.status ?? current?.status;
        const nextLastSeen =
          nextStatus === 'online'
            ? undefined
            : nextStatus === 'offline'
              ? parsed.lastSeenAt
              : (parsed.lastSeenAt ?? current?.last_seen_at);

        if (!current && !nextStatus && !nextLastSeen) return prev;

        const nextEntry: UserDirectoryEntry = {
          id: parsed.userId,
          username: current?.username || `user_${parsed.userId}`,
          display_name: current?.display_name || `Пользователь #${parsed.userId}`,
          avatar: current?.avatar,
          status: nextStatus,
          last_seen_at: nextLastSeen,
        };

        if (
          current &&
          current.status === nextEntry.status &&
          current.last_seen_at === nextEntry.last_seen_at
        ) {
          return prev;
        }

        return { ...prev, [parsed.userId]: nextEntry };
      });
    };

    const unsubStatus = subscribe('user:status_changed', data => applyPresenceUpdate(data));
    const unsubFriendStatus = subscribe('friend_status_changed', data => applyPresenceUpdate(data));
    const unsubOnline = subscribe('user:online', data => applyPresenceUpdate(data, 'online'));
    const unsubOffline = subscribe('user:offline', data => applyPresenceUpdate(data, 'offline'));

    return () => {
      unsubStatus?.();
      unsubFriendStatus?.();
      unsubOnline?.();
      unsubOffline?.();
    };
  }, [subscribe]);

  const rememberMessageSender = useCallback((senderId: number, senderUsername: string) => {
    if (!senderId) return;

    setUserDirectory(prev => {
      const current = prev[senderId];
      const nextEntry: UserDirectoryEntry = {
        id: senderId,
        username: senderUsername || current?.username || `user_${senderId}`,
        display_name: current?.display_name || senderUsername || `Пользователь #${senderId}`,
        avatar: current?.avatar,
        status: current?.status ?? 'offline',
        last_seen_at: current?.last_seen_at,
      };

      if (
        current &&
        current.status === nextEntry.status &&
        current.last_seen_at === nextEntry.last_seen_at &&
        current.username === nextEntry.username
      ) {
        return prev;
      }

      return { ...prev, [senderId]: nextEntry };
    });
  }, []);

  const upsertUsers = useCallback((entries: UserDirectoryEntry[]) => {
    setUserDirectory(prev => {
      const next = { ...prev };
      let changed = false;

      for (const entry of entries) {
        const current = next[entry.id];
        if (
          current &&
          current.username === entry.username &&
          current.display_name === entry.display_name &&
          current.avatar === entry.avatar &&
          current.status === entry.status &&
          current.last_seen_at === entry.last_seen_at
        ) {
          continue;
        }
        next[entry.id] = entry;
        changed = true;
      }

      return changed ? next : prev;
    });
  }, []);

  const resolveDirectPeer = useCallback((userId: number): Friend | null => {
    const friend = friends.find(entry => entry.id === userId);
    if (friend) return friend;

    const user = userDirectory[userId];
    if (!user) return null;

    return {
      id: user.id,
      username: user.username,
      display_name: user.display_name || user.username,
      avatar: user.avatar,
      status: user.status === 'busy' ? 'away' : (user.status || 'offline'),
      last_seen_at: user.last_seen_at,
    };
  }, [friends, userDirectory]);

  const mergeLiveFriend = useCallback((selectedFriend: Friend | null): Friend | null => {
    if (!selectedFriend) return null;

    const friendFromContext = friends.find(entry => entry.id === selectedFriend.id);
    if (friendFromContext) return friendFromContext;

    const directoryUser = userDirectory[selectedFriend.id];
    if (!directoryUser) return selectedFriend;

    return {
      ...selectedFriend,
      username: directoryUser.username || selectedFriend.username,
      display_name: directoryUser.display_name || selectedFriend.display_name,
      avatar: directoryUser.avatar || selectedFriend.avatar,
      status: (directoryUser.status === 'busy'
        ? 'away'
        : (directoryUser.status || selectedFriend.status)) as Friend['status'],
      last_seen_at: directoryUser.last_seen_at ?? selectedFriend.last_seen_at,
    };
  }, [friends, userDirectory]);

  const emptyDirectory = useMemo(() => Object.keys(userDirectory).length === 0, [userDirectory]);

  return {
    emptyDirectory,
    mergeLiveFriend,
    rememberMessageSender,
    resolveDirectPeer,
    upsertUsers,
    userDirectory,
  };
}
