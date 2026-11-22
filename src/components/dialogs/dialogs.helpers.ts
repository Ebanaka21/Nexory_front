import type { Conversation } from '../../api/conversations';
import type { Dialog, SortMode } from './dialogs.types';

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/api\/?$/, '');

interface AttachmentPreview {
  url: string;
  name?: string;
  mime?: string;
}

interface MessagePreviewMeta {
  text: string;
  imageUrl?: string;
}

function resolveAttachmentUrl(url: string): string {
  return url.startsWith('http') ? url : `${API_BASE}${url}`;
}

function normalizeAttachment(candidate: unknown): AttachmentPreview | null {
  if (!candidate || typeof candidate !== 'object') return null;

  const value = candidate as Record<string, unknown>;
  const url = typeof value.url === 'string' ? value.url : null;
  if (!url) return null;

  const name =
    typeof value.name === 'string'
      ? value.name
      : typeof value.originalName === 'string'
        ? value.originalName
        : typeof value.original_name === 'string'
          ? value.original_name
          : undefined;
  const mime =
    typeof value.mime === 'string'
      ? value.mime
      : typeof value.mimeType === 'string'
        ? value.mimeType
        : typeof value.content_type === 'string'
          ? value.content_type
          : undefined;

  return { url, name, mime };
}

function parseAttachmentPreview(attachment?: string): AttachmentPreview[] {
  if (!attachment) return [];

  if (!attachment.startsWith('[') && !attachment.startsWith('{')) {
    return [{ url: attachment }];
  }

  try {
    const parsed = JSON.parse(attachment) as unknown;
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => normalizeAttachment(item))
        .filter((item): item is AttachmentPreview => Boolean(item));
    }

    const normalized = normalizeAttachment(parsed);
    return normalized ? [normalized] : [{ url: attachment }];
  } catch {
    return [{ url: attachment }];
  }
}

function getAttachmentKind(
  attachment: AttachmentPreview,
  messageType?: string,
  text?: string,
): 'image' | 'video' | 'audio' | 'file' {
  if (messageType === 'voice') return 'audio';

  const source = `${attachment.name || ''} ${attachment.url} ${text || ''}`.toLowerCase();
  const mime = attachment.mime?.toLowerCase() || '';

  if (mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg|bmp|ico)(\?|$|\s)/.test(source)) return 'image';
  if (mime.startsWith('video/') || /\.(mp4|webm|mov|avi|mkv)(\?|$|\s)/.test(source)) return 'video';
  if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|aac|flac|m4a)(\?|$|\s)/.test(source)) return 'audio';
  return 'file';
}

export function getMessagePreviewMeta(text: string, attachment?: string, messageType?: string): MessagePreviewMeta {
  if (messageType === 'voice') {
    return { text: 'Голосовое сообщение' };
  }

  const attachments = parseAttachmentPreview(attachment);
  const previewImage = attachments.find((item) => getAttachmentKind(item, messageType, text) === 'image');

  if (!attachment) {
    return { text: text || 'Нет сообщений' };
  }

  const isCaption = Boolean(text) && !/\.\w{1,10}$/.test(text) && !/^\d+ файлов$/i.test(text.trim());
  if (isCaption) {
    return {
      text,
      imageUrl: previewImage ? resolveAttachmentUrl(previewImage.url) : undefined,
    };
  }

  const firstAttachment = attachments[0];
  const fileKind = firstAttachment ? getAttachmentKind(firstAttachment, messageType, text) : 'file';

  switch (fileKind) {
    case 'image':
      return {
        text: 'Фотография',
        imageUrl: previewImage ? resolveAttachmentUrl(previewImage.url) : undefined,
      };
    case 'video':
      return { text: 'Видео' };
    case 'audio':
      return { text: 'Аудиозапись' };
    default:
      return { text: 'Файл' };
  }
}

export function getMessagePreview(text: string, attachment?: string, messageType?: string): string {
  return getMessagePreviewMeta(text, attachment, messageType).text;
}

export function getConversationTimestamp(conv: Conversation): number {
  if (!conv.last_message_at) return 0;
  return new Date(conv.last_message_at).getTime();
}

export function sortConversationList(list: Conversation[], mode: SortMode): Conversation[] {
  const sorted = [...list];

  if (mode === 'unread') {
    sorted.sort((a, b) => {
      const pinDiff = Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned));
      if (pinDiff !== 0) return pinDiff;
      const unreadDiff = (b.unread_count || 0) - (a.unread_count || 0);
      if (unreadDiff !== 0) return unreadDiff;
      return getConversationTimestamp(b) - getConversationTimestamp(a);
    });
    return sorted;
  }

  if (mode === 'pinned') {
    sorted.sort((a, b) => {
      const pinDiff = Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned));
      if (pinDiff !== 0) return pinDiff;
      return getConversationTimestamp(b) - getConversationTimestamp(a);
    });
    return sorted;
  }

  sorted.sort((a, b) => {
    const pinDiff = Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned));
    if (pinDiff !== 0) return pinDiff;
    return getConversationTimestamp(b) - getConversationTimestamp(a);
  });
  return sorted;
}

export function mapConversationToDialog(
  conv: Conversation,
  displayName: string,
  isOnline: boolean,
  avatar?: string,
): Dialog {
  const preview = getMessagePreviewMeta(
    conv.last_message?.text || '',
    conv.last_message?.attachment,
    conv.last_message?.type,
  );

  return {
    id: conv.id,
    name: displayName,
    lastMessage: preview.text,
    lastMessagePreviewImage: preview.imageUrl,
    lastMessageTime: conv.last_message?.created_at || conv.updated_at,
    unreadCount: conv.unread_count || 0,
    avatar,
    isOnline,
    isPinned: conv.is_pinned,
    isArchived: conv.is_archived,
    isMuted: conv.is_muted,
    conversationId: conv.id,
    type: conv.type,
    participantCount: conv.participant_count,
  };
}
