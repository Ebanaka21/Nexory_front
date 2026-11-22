import api from './axios';

export type ConversationRole = 'owner' | 'admin' | 'moderator' | 'member';

export type PermissionKey =
  | 'send_messages'
  | 'send_media'
  | 'send_stickers'
  | 'pin_messages'
  | 'add_members'
  | 'change_group_info'
  | 'delete_messages'
  | 'mute_members';

export interface GroupPermissions {
  admin: Partial<Record<PermissionKey, boolean>>;
  moderator: Partial<Record<PermissionKey, boolean>>;
  member: Partial<Record<PermissionKey, boolean>>;
}

export interface BannedUser {
  id: number;
  username: string;
  display_name?: string;
  avatar?: string;
  banned_at?: string;
  banned_by?: number;
}

export interface Conversation {
  id: number;
  type: 'direct' | 'group';
  name?: string;
  description?: string;
  creator_id?: number;
  avatar?: string;
  participants: number[];
  participant_count: number;
  participant_roles?: Record<string, 'owner' | 'admin' | 'moderator'>;
  current_user_role?: ConversationRole;
  is_owner?: boolean;
  is_admin?: boolean;
  last_message?: {
    id: number;
    text: string;
    attachment?: string;
    type?: string;
    sender: {
      id: number;
      username: string;
      display_name?: string;
    };
    created_at: string;
  };
  unread_count?: number;
  is_pinned?: boolean;
  is_archived?: boolean;
  is_muted?: boolean;
  muted_until?: string | 'forever' | null;
  last_message_at?: string;
  created_at: string;
  updated_at: string;
}

export interface ConversationResponse {
  success: boolean;
  conversation?: Conversation;
  conversations?: Conversation[];
  message?: string;
}

// Получить список диалогов
export async function getConversations(): Promise<Conversation[]> {
  const response = await api.get<ConversationResponse>('/conversations');
  if (response.data.success && response.data.conversations) {
    return response.data.conversations;
  }
  return [];
}

// Получить диалог по ID
export async function getConversation(id: number): Promise<Conversation | null> {
  const response = await api.get<ConversationResponse>(`/conversations/${id}`);
  if (response.data.success && response.data.conversation) {
    return response.data.conversation;
  }
  return null;
}

// Создать диалог с другом (прямой диалог)
export async function createDirectConversation(friendId: number): Promise<Conversation> {
  const response = await api.post<ConversationResponse>('/conversations', {
    type: 'direct',
    participant_ids: [friendId],
  });
  if (response.data.success && response.data.conversation) {
    return response.data.conversation;
  }
  throw new Error(response.data.message || 'Ошибка создания диалога');
}

// Создать групповой диалог
export async function createGroupConversation(
  name: string,
  participantIds: number[],
  description?: string
): Promise<Conversation> {
  const response = await api.post<ConversationResponse>('/conversations', {
    type: 'group',
    name,
    description,
    participant_ids: participantIds,
  });
  if (response.data.success && response.data.conversation) {
    return response.data.conversation;
  }
  throw new Error(response.data.message || 'Ошибка создания диалога');
}

// Обновить диалог
export async function updateConversation(
  id: number,
  data: { name?: string; description?: string; avatar?: string }
): Promise<Conversation> {
  const response = await api.put<ConversationResponse>(`/conversations/${id}`, data);
  if (response.data.success && response.data.conversation) {
    return response.data.conversation;
  }
  throw new Error(response.data.message || 'Ошибка обновления диалога');
}

// Обновить персональные настройки диалога
export async function updateConversationPreferences(
  id: number,
  data: {
    is_pinned?: boolean;
    is_archived?: boolean;
    mute_for?: 'off' | '1h' | '8h' | '24h' | 'forever';
  }
): Promise<{ is_pinned: boolean; is_archived: boolean; is_muted: boolean; muted_until: string | 'forever' | null }> {
  const response = await api.put(`/conversations/${id}/preferences`, data);
  if (response.data.success) {
    return response.data.preferences;
  }
  throw new Error(response.data.message || 'Ошибка обновления настроек диалога');
}

// Удалить диалог
export async function deleteConversation(id: number): Promise<void> {
  const response = await api.delete<ConversationResponse>(`/conversations/${id}`);
  if (!response.data.success) {
    throw new Error(response.data.message || 'Ошибка удаления диалога');
  }
}

// Добавить участника в групповой диалог
export async function addParticipant(conversationId: number, userId: number): Promise<Conversation> {
  const response = await api.post<ConversationResponse>(
    `/conversations/${conversationId}/participants`,
    { user_id: userId }
  );
  if (response.data.success && response.data.conversation) {
    return response.data.conversation;
  }
  throw new Error(response.data.message || 'Ошибка добавления участника');
}

// Удалить участника из диалога
export async function removeParticipant(conversationId: number, userId: number): Promise<Conversation> {
  const response = await api.delete<ConversationResponse>(
    `/conversations/${conversationId}/participants/${userId}`
  );
  if (response.data.success && response.data.conversation) {
    return response.data.conversation;
  }
  throw new Error(response.data.message || 'Ошибка удаления участника');
}













// Update participant role in group chat
export async function updateParticipantRole(
  conversationId: number,
  userId: number,
  role: 'admin' | 'moderator' | 'member'
): Promise<Conversation> {
  const response = await api.put<ConversationResponse>(
    `/conversations/${conversationId}/participants/${userId}/role`,
    { role }
  );
  if (response.data.success && response.data.conversation) {
    return response.data.conversation;
  }
  throw new Error(response.data.message || 'Failed to update participant role');
}

// Мут участника группы администратором
export async function muteParticipant(
  conversationId: number,
  userId: number,
  duration: '10m' | '1h' | '1d' | 'forever'
): Promise<void> {
  const response = await api.post(`/conversations/${conversationId}/participants/${userId}/mute`, { duration });
  if (!response.data.success) {
    throw new Error(response.data.message || 'Ошибка мута участника');
  }
}

// Бан участника (исключение + запрет вернуться)
export async function banParticipant(
  conversationId: number,
  userId: number
): Promise<void> {
  const response = await api.post(`/conversations/${conversationId}/participants/${userId}/ban`);
  if (!response.data.success) {
    throw new Error(response.data.message || 'Ошибка блокировки участника');
  }
}

// Разбан участника
export async function unbanParticipant(
  conversationId: number,
  userId: number
): Promise<void> {
  const response = await api.delete(`/conversations/${conversationId}/bans/${userId}`);
  if (!response.data.success) {
    throw new Error(response.data.message || 'Ошибка разблокировки');
  }
}

// Список забаненных участников
export async function getBannedUsers(conversationId: number): Promise<BannedUser[]> {
  const response = await api.get(`/conversations/${conversationId}/bans`);
  if (response.data.success) {
    return response.data.banned_users || [];
  }
  return [];
}

// Получить права ролей для группы
export async function getGroupPermissions(conversationId: number): Promise<GroupPermissions> {
  const response = await api.get(`/conversations/${conversationId}/permissions`);
  if (response.data.success && response.data.permissions) {
    return response.data.permissions;
  }
  throw new Error(response.data.message || 'Ошибка загрузки прав');
}

// Обновить права ролей для группы
export async function updateGroupPermissions(
  conversationId: number,
  permissions: GroupPermissions
): Promise<void> {
  const response = await api.put(`/conversations/${conversationId}/permissions`, { permissions });
  if (!response.data.success) {
    throw new Error(response.data.message || 'Ошибка сохранения прав');
  }
}
