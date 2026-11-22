export type PresenceStatus = 'online' | 'offline' | 'away' | 'busy';

export interface WebSocketChatMessagePayload {
  id: number;
  conversation_id: number;
  conversation_type?: 'direct' | 'group';
  user_id: number;
  message: string;
  is_mention?: boolean;
  is_muted?: boolean;
  attachment?: string;
  type?: string;
  reply_to_id?: number;
  reply_to?: unknown;
  replyTo?: unknown;
  mood?: string;
  forwarded_from?: unknown;
  forwardedFrom?: unknown;
  voice_duration?: number;
  voice_waveform?: number[];
  created_at: string;
  edited_at?: string;
  link_preview?: {
    url: string;
    title?: string;
    description?: string;
    image?: string;
    site_name?: string;
    domain?: string;
  };
  user?: {
    id: number;
    username: string;
    display_name?: string;
    avatar?: string;
  };
}

export interface WebSocketMessageDeletedPayload {
  conversation_id: number;
  message_id: number;
  last_message?: {
    id: number;
    text?: string;
    attachment?: string;
    type?: string;
    created_at?: string;
    sender?: {
      id: number;
      username: string;
      display_name?: string;
    };
  };
}

export interface WebSocketMessagesClearedPayload {
  conversation_id: number;
}

export interface WebSocketMessageReadPayload {
  conversation_id: number;
  reader_id?: number;
  message_id?: number;
  message_ids?: number[];
  id?: number;
  read_at?: string;
}

export interface WebSocketReactionUpdatedPayload {
  conversation_id: number;
  message_id: number;
  reactions: unknown[];
}

export interface WebSocketMessageUpdatedPayload {
  conversation_id: number;
  message_id: number;
  message: string;
  edited_at?: string;
}

export interface WebSocketPinnedPayload {
  conversation_id: number;
  message_id?: number;
}

export interface WebSocketConversationPreferencesPayload {
  conversation_id: number;
  is_pinned: boolean;
  is_archived: boolean;
  is_muted: boolean;
  muted_until?: string | null;
}

export interface WebSocketConversationDeletedPayload {
  conversation_id: number;
}

export interface WebSocketPresencePayload {
  userId?: number;
  user_id?: number;
  id?: number;
  status?: PresenceStatus;
  last_seen_at?: string;
}

export interface WebSocketChatActivityPayload {
  conversation_id?: number;
  target_user_id?: number;
  username?: string;
}

export interface WebSocketCallIncomingPayload {
  call_id: number;
  conversation_id: number;
  caller: {
    id: number;
    username: string;
    avatar?: string | null;
  };
  sdp_offer: unknown;
}

export interface WebSocketCallAnsweredPayload {
  call_id: number;
  sdp_answer: unknown;
}

export interface WebSocketCallEndedPayload {
  call_id: number;
}

export interface WebSocketCallIceCandidatePayload {
  call_id: number;
  candidate: RTCIceCandidateInit;
}

export interface WebSocketEventPayloadMap {
  'message:new': WebSocketChatMessagePayload;
  'message:updated': WebSocketMessageUpdatedPayload;
  'message:deleted': WebSocketMessageDeletedPayload;
  'messages:cleared': WebSocketMessagesClearedPayload;
  'conversation:preferences_updated': WebSocketConversationPreferencesPayload;
  'conversation:deleted': WebSocketConversationDeletedPayload;
  'user:online': number | WebSocketPresencePayload;
  'user:offline': number | WebSocketPresencePayload;
  'user:status_changed': WebSocketPresencePayload;
  'friend_status_changed': WebSocketPresencePayload;
  'message:read': WebSocketMessageReadPayload;
  'reaction:updated': WebSocketReactionUpdatedPayload;
  'message:pinned': WebSocketPinnedPayload;
  'message:unpinned': WebSocketPinnedPayload;
  'friend:request_received': unknown;
  'friend:request_accepted': unknown;
  'friend:request_declined': unknown;
  'friend:request_cancelled': unknown;
  'friend:removed': unknown;
  'user:profile_updated': { user_id: number };
  'notifications:preferences_updated': unknown;
  'devices:updated': unknown;
  'session:revoked': unknown;
  'call:incoming': WebSocketCallIncomingPayload;
  'call:answered': WebSocketCallAnsweredPayload;
  'call:declined': WebSocketCallEndedPayload;
  'call:ended': WebSocketCallEndedPayload;
  'call:ice_candidate': WebSocketCallIceCandidatePayload;
  'user_typing': WebSocketChatActivityPayload;
  'user_stopped_typing': WebSocketChatActivityPayload;
  'user_voice_recording': WebSocketChatActivityPayload;
  'user_stopped_voice_recording': WebSocketChatActivityPayload;
}

export type WebSocketEventName = keyof WebSocketEventPayloadMap;
