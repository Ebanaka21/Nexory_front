// Утилиты для работы с WebSocket
const defaultWsUrl =
  typeof window === 'undefined'
    ? 'ws://localhost:8080/ws'
    : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`;
const rawWsUrl = import.meta.env.VITE_WS_URL || defaultWsUrl;
const isHttpsPage = typeof window !== 'undefined' && window.location.protocol === 'https:';
const isLocalWs = /^ws:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/i.test(rawWsUrl);

export const WS_URL =
  isHttpsPage && rawWsUrl.startsWith('ws://') && !isLocalWs
    ? `wss://${rawWsUrl.slice('ws://'.length)}`
    : rawWsUrl;

export function getRoomId(userId1: number, userId2: number): string {
  // Сортируем ID для единообразия (диалог между двумя пользователями)
  const [id1, id2] = [userId1, userId2].sort((a, b) => a - b);
  return `dialog:${id1}:${id2}`;
}

export function parseRoomId(roomId: string): { userId1: number; userId2: number } | null {
  const match = roomId.match(/^dialog:(\d+):(\d+)$/);
  if (!match) return null;

  return {
    userId1: parseInt(match[1], 10),
    userId2: parseInt(match[2], 10),
  };
}














