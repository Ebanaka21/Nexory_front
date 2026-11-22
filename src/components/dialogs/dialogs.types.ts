export interface Dialog {
  id: number;
  name: string;
  lastMessage: string;
  lastMessagePreviewImage?: string;
  lastMessageTime: string;
  unreadCount: number;
  avatar?: string;
  isOnline: boolean;
  isPinned?: boolean;
  isArchived?: boolean;
  isMuted?: boolean;
  conversationId?: number;
  type?: 'direct' | 'group';
  participantCount?: number;
}

export interface UserDirectoryEntry {
  id: number;
  username: string;
  display_name?: string;
  avatar?: string;
  status?: 'online' | 'offline' | 'away' | 'busy';
  last_seen_at?: string;
}

export type SortMode = 'date' | 'unread' | 'pinned';
