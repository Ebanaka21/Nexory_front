import api from './axios';
import axios from 'axios';

export interface Message {
  id: number;
  conversation_id: number;
  user_id: number;
  message: string;
  attachment?: string;
  type?: string;
  mood?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  forwarded_from?: any;
  reply_to_id?: number;
  is_read?: boolean;
  read_at?: string;
  is_edited?: boolean;
  edited_at?: string;
  created_at: string;
  updated_at?: string;
  user?: {
    id: number;
    username: string;
    display_name?: string;
  };
  replyTo?: Message;
  reactions?: Reaction[];
  voice_duration?: number;
  voice_waveform?: number[];
  link_preview?: {
    url: string;
    title?: string;
    description?: string;
    image?: string;
    site_name?: string;
    domain?: string;
  };
}

// Helper: map backend snake_case JSON keys to frontend camelCase
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapMessage(raw: any): Message {
  if (!raw) return raw;
  return {
    ...raw,
    replyTo: raw.reply_to ? mapMessage(raw.reply_to) : raw.replyTo,
    voice_duration: raw.voice_duration ?? raw.voiceDuration,
    voice_waveform: raw.voice_waveform ?? raw.voiceWaveform,
    mood: raw.mood,
    forwarded_from: raw.forwarded_from ?? raw.forwardedFrom,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapPinnedMessage(raw: any): PinnedMessage {
  if (!raw) return raw;
  return {
    ...raw,
    message: raw.message ? mapMessage(raw.message) : undefined,
  };
}

export interface PinnedMessage {
  id: number;
  conversation_id: number;
  message_id: number;
  pinned_by: number;
  tags?: string[];
  created_at: string;
  updated_at?: string;
  message?: Message;
  user?: {
    id: number;
    username: string;
    display_name?: string;
  };
}

export interface MessagesResponse {
  success: boolean;
  messages?: {
    data: Message[];
    current_page: number;
    last_page: number;
    total: number;
    per_page: number;
  };
  message?: string;
}

// Загрузка сообщений диалога с пагинацией
export async function fetchMessages(
  conversationId: number,
  page: number = 1,
  perPage: number = 50
): Promise<{ data: Message[]; meta: { currentPage: number; totalPages: number; total: number; perPage: number } }> {
  const response = await api.get<MessagesResponse>(`/conversations/${conversationId}/messages`, {
    params: {
      page,
      per_page: perPage,
    },
  });

  if (response.data.success && response.data.messages) {
    return {
      data: response.data.messages.data.map(mapMessage),
      meta: {
        currentPage: response.data.messages.current_page,
        totalPages: response.data.messages.last_page,
        total: response.data.messages.total,
        perPage: response.data.messages.per_page,
      },
    };
  }

  throw new Error(response.data.message || 'Ошибка загрузки сообщений');
}

// Отправка сообщения в диалог
export async function sendMessage(
  conversationId: number,
  text: string,
  replyToId?: number,
  attachment?: string,
  options?: { mood?: string; forwarded_from?: Record<string, unknown> }
): Promise<Message> {
  const response = await api.post<{ success: boolean; message: Message }>(`/conversations/${conversationId}/messages`, {
    conversation_id: conversationId,
    message: text,
    reply_to_id: replyToId,
    attachment: attachment,
    type: attachment ? 'file' : 'text',
    mood: options?.mood,
    forwarded_from: options?.forwarded_from,
  });

  if (response.data.success && response.data.message) {
    return mapMessage(response.data.message);
  }

  throw new Error('Ошибка отправки сообщения');
}

// Редактировать сообщение
export async function editMessage(messageId: number, text: string): Promise<Message> {
  const response = await api.put<{ success: boolean; message: Message }>(`/messages/${messageId}`, {
    message: text,
  });

  if (response.data.success && response.data.message) {
    return mapMessage(response.data.message);
  }

  throw new Error('Ошибка редактирования сообщения');
}

// Удалить сообщение
export async function deleteMessage(messageId: number): Promise<void> {
  try {
    const response = await api.delete<{ success: boolean; message?: string }>(`/messages/${messageId}`);
    if (!response.data.success) {
    throw new Error(response.data.message || 'Failed to unpin message');
    }
  } catch (error) {
    // Already removed in another client/tab - treat as success.
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return;
    }
    throw error;
  }
}

// Очистить историю диалога
export async function clearConversationMessages(conversationId: number): Promise<void> {
  const response = await api.delete<{ success: boolean; message?: string }>(`/conversations/${conversationId}/messages`);
  if (!response.data.success) {
    throw new Error(response.data.message || 'Failed to unpin message');
  }
}

// Отметить сообщение как прочитанное
export async function markMessageAsRead(messageId: number): Promise<void> {
  const response = await api.post<{ success: boolean; message?: string }>(`/messages/${messageId}/read`);
  if (!response.data.success) {
    throw new Error(response.data.message || 'Failed to unpin message');
  }
}

// Отметить несколько сообщений как прочитанных (legacy для совместимости)
export async function markMessagesAsRead(_friendId: number, messageIds: number[]): Promise<void> {
  // Отмечаем каждое сообщение отдельно
  await Promise.all(messageIds.map(id => markMessageAsRead(id)));
}

export async function searchConversationMessages(conversationId: number, q: string, limit: number = 50): Promise<Message[]> {
  const response = await api.get<{ success: boolean; messages?: Message[] }>(`/conversations/${conversationId}/messages/search`, {
    params: { q, limit },
  });
  if (response.data.success && response.data.messages) {
    return response.data.messages.map(mapMessage);
  }
  return [];
}

export async function forwardMessage(messageId: number, targetConversationId: number): Promise<Message> {
  const response = await api.post<{ success: boolean; message: Message }>(`/messages/${messageId}/forward`, {
    target_conversation_id: targetConversationId,
  });

  if (response.data.success && response.data.message) {
    return mapMessage(response.data.message);
  }

  throw new Error('Ошибка пересылки сообщения');
}

// Pinned messages
export async function getPinnedMessages(conversationId: number): Promise<PinnedMessage[]> {
  const response = await api.get<{ success: boolean; pinned_messages?: PinnedMessage[]; message?: string }>(
    `/conversations/${conversationId}/pinned`
  );
  if (response.data.success && response.data.pinned_messages) {
    return response.data.pinned_messages.map(mapPinnedMessage);
  }
  return [];
}

export async function pinMessage(messageId: number, tags: string[] = []): Promise<PinnedMessage> {
  const response = await api.post<{ success: boolean; pinned_message?: PinnedMessage; message?: string }>(
    `/messages/${messageId}/pin`,
    { tags }
  );
  if (response.data.success && response.data.pinned_message) {
    return mapPinnedMessage(response.data.pinned_message);
  }
  throw new Error(response.data.message || 'Failed to pin message');
}

export async function unpinMessage(messageId: number): Promise<void> {
  const response = await api.delete<{ success: boolean; message?: string }>(`/messages/${messageId}/pin`);
  if (!response.data.success) {
    throw new Error(response.data.message || 'Failed to unpin message');
  }
}

export interface Reaction {
  emoji: string;
  count: number;
  users: { user_id: number; username: string }[];
}

export async function toggleReaction(messageId: number, emoji: string): Promise<{ action: string; reactions: Reaction[] }> {
  const response = await api.post<{ success: boolean; action: string; reactions: Reaction[] }>(`/messages/${messageId}/reactions`, { emoji });
  if (response.data.success) {
    return { action: response.data.action, reactions: response.data.reactions };
  }
  throw new Error('Ошибка реакции');
}

export interface UploadFileOptions {
  onProgress?: (percent: number) => void;
  compressImages?: boolean;
}

async function compressImageIfNeeded(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  if (file.type === 'image/gif') return file;
  if (file.size < 300 * 1024) return file;

  const imageUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Image decode failed'));
      img.src = imageUrl;
    });

    const maxSide = 1920;
    const biggestSide = Math.max(image.width, image.height);
    const scale = biggestSide > maxSide ? maxSide / biggestSide : 1;
    const targetW = Math.max(1, Math.round(image.width * scale));
    const targetH = Math.max(1, Math.round(image.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(image, 0, 0, targetW, targetH);

    const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) => {
      if (outputType === 'image/png') {
        canvas.toBlob(resolve, outputType);
      } else {
        canvas.toBlob(resolve, outputType, 0.82);
      }
    });

    if (!blob || blob.size >= file.size) return file;

    const ext = outputType === 'image/png' ? '.png' : '.jpg';
    const name = file.name.replace(/\.[^.]+$/, '') + ext;
    return new File([blob], name, { type: outputType, lastModified: Date.now() });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

// Загрузка файла
export async function uploadFile(file: File, options: UploadFileOptions = {}): Promise<{ url: string; originalName: string; mimeType: string; size: number }> {
  const fileToUpload = options.compressImages === false ? file : await compressImageIfNeeded(file);
  const formData = new FormData();
  formData.append('file', fileToUpload);
  formData.append('type', 'message_attachment');
  formData.append('is_public', 'true');

  const response = await api.post('/files/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (event) => {
      if (!options.onProgress || !event.total) return;
      const percent = Math.round((event.loaded * 100) / event.total);
      options.onProgress(percent);
    },
  });

  if (response.data.success && response.data.data) {
    return {
      url: response.data.data.url,
      originalName: response.data.data.original_name,
      mimeType: response.data.data.mime_type,
      size: response.data.data.size,
    };
  }

  throw new Error(response.data.message || 'Ошибка загрузки файла');
}
