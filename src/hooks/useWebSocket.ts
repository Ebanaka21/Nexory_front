// src/hooks/useWebSocket.ts
import { useEffect, useCallback, useRef } from 'react';
import { io } from '../utils/socket-bridge';
import { WS_URL } from '../utils/websocket';
import { getInMemoryToken } from '../api/axios';
import type { User } from '../types/types';
import type { WebSocketEventName, WebSocketEventPayloadMap } from './useWebSocket.types';

export interface Message {
  id: number;
  content: string;
  type: string;
  user_id: number;
  conversation_id: number;
  created_at: string;
  updated_at: string;
}

// Экспортируем как WebSocketMessage для совместимости с существующим кодом
export type WebSocketMessage = Message;

// ===================== Singleton shared connection =====================
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let sharedSocket: any = null;
let sharedUserId: number | null = null;
let refCount = 0;
const sharedListeners = new Map<WebSocketEventName, Set<(payload: unknown) => void>>();
let lastTokenReconnectAt = 0;

const ALL_EVENTS: WebSocketEventName[] = [
  'message:new', 'message:updated', 'message:deleted',
  'messages:cleared', 'conversation:preferences_updated', 'conversation:deleted',
  'message:read', 'reaction:updated',
  'message:pinned', 'message:unpinned',
  'user:online', 'user:offline', 'user:status_changed', 'friend_status_changed',
  'friend:request_received', 'friend:request_accepted',
  'friend:request_declined', 'friend:request_cancelled',
  'friend:removed',
  'user:profile_updated',
  'notifications:preferences_updated',
  'devices:updated', 'session:revoked',
  'call:incoming', 'call:answered', 'call:declined',
  'call:ended', 'call:ice_candidate',
  'user_typing', 'user_stopped_typing',
  'user_voice_recording', 'user_stopped_voice_recording',
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function setupSocketHandlers(socket: any) {
  socket.on('connect', () => {
    console.log('WebSocket: Connected');
    socket.emit('user_online', {});
    socket.emit('update_status', { status: 'online' });
  });

  socket.on('connect_error', (error: unknown) => {
    console.error('WebSocket: Connection error:', error);
  });

  socket.on('disconnect', (reason: string) => {
    console.log('WebSocket: Disconnected:', reason);
  });

  // Register dispatchers for all events
  for (const event of ALL_EVENTS) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    socket.on(event, (data: any) => {
      const listeners = sharedListeners.get(event);
      if (listeners) {
        listeners.forEach(callback => callback(data));
      }
    });
  }
}

function disconnectSharedSocket() {
  if (!sharedSocket) return;
  sharedSocket.disconnect();
  sharedSocket = null;
  sharedUserId = null;
  refCount = 0;
  sharedListeners.clear();
}

function getOrCreateSocket(userId: number, username: string): typeof sharedSocket {
  if (sharedSocket && sharedUserId === userId) {
    refCount++;
    return sharedSocket;
  }

  // Different user — disconnect old
  if (sharedSocket) {
    console.log('WebSocket: Switching user, disconnecting old socket');
    disconnectSharedSocket();
  }

  const token = getInMemoryToken();
  if (!token) {
    console.log('WebSocket: No token available');
    return null;
  }

  console.log('WebSocket: Creating shared connection for user', userId);

  const socket = io(WS_URL, {
    auth: {
      token: () => getInMemoryToken() || token,
      room: `user_${userId}`,
      username,
    },
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: Infinity,
  });

  setupSocketHandlers(socket);

  sharedSocket = socket;
  sharedUserId = userId;
  refCount = 1;

  return socket;
}

function releaseSocket() {
  refCount = Math.max(0, refCount - 1);

  if (refCount === 0) {
    disconnectSharedSocket();
  }
}

// ===================== Hook =====================

export const useWebSocket = (user: User | null) => {
  const userIdRef = useRef<number | null>(null);

  useEffect(() => {
    const userId = user?.id ?? null;

    // No user — release if we held a ref
    if (!userId) {
      if (userIdRef.current !== null) {
        releaseSocket();
        userIdRef.current = null;
      }
      return;
    }

    // Same user — skip (already holding a ref)
    if (userIdRef.current === userId) {
      return;
    }

    // If previously held a different user, release first
    if (userIdRef.current !== null) {
      releaseSocket();
    }

    const socket = getOrCreateSocket(userId, user?.username || '');
    userIdRef.current = socket ? userId : null;

    return () => {
      if (userIdRef.current !== null) {
        releaseSocket();
        userIdRef.current = null;
      }
    };
  // Depend on user.id, not user object reference
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    const handleTokenUpdate = (event: Event) => {
      if (!sharedSocket || !user?.id || sharedUserId !== user.id) {
        return;
      }

      const customEvent = event as CustomEvent<{ token?: string | null }>;
      const newToken = customEvent.detail?.token;
      if (!newToken) {
        return;
      }

      const now = Date.now();
      if (now - lastTokenReconnectAt < 500) {
        return;
      }
      lastTokenReconnectAt = now;

      if (typeof sharedSocket.updateAuth === 'function') {
        sharedSocket.updateAuth(
          {
            token: () => getInMemoryToken() || newToken,
            room: `user_${user.id}`,
            username: user.username || '',
          },
          false
        );
      }
    };

    window.addEventListener('nexory:token-updated', handleTokenUpdate as EventListener);
    return () => {
      window.removeEventListener('nexory:token-updated', handleTokenUpdate as EventListener);
    };
  }, [user?.id, user?.username]);

  const subscribe = useCallback(
    <TEvent extends WebSocketEventName>(
      event: TEvent,
      callback: (payload: WebSocketEventPayloadMap[TEvent]) => void
    ) => {
      if (!sharedListeners.has(event)) {
        sharedListeners.set(event, new Set());
      }
      sharedListeners.get(event)?.add(callback as (payload: unknown) => void);

      return () => {
        sharedListeners.get(event)?.delete(callback as (payload: unknown) => void);
      };
    },
    []
  );

  const emit = useCallback((event: string, data?: unknown) => {
    if (!sharedSocket) {
      return;
    }

    // SocketBridge queues messages while reconnecting.
    sharedSocket.emit(event, data);
  }, []);

  const sendMessage = useCallback(
    (conversationId: number, content: string, type: string = 'text') => {
      emit('message:send', {
        conversation_id: conversationId,
        content,
        type,
        timestamp: new Date().toISOString(),
      });
    },
    [emit]
  );

  return {
    socket: sharedSocket,
    subscribe,
    emit,
    sendMessage,
    isConnected: sharedSocket?.connected ?? false,
  };
};
