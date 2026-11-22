import type { Conversation } from '../../api/conversations';
import type { AttachmentInfo, GroupElevatedRole, UserProfileLite } from './messageDialog.types';

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/api\/?$/, '');
const CALL_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];
const URL_REGEX = /https?:\/\/[^\s<>"{}|\\^\x60]+/g;

export { API_BASE, CALL_ICE_SERVERS, URL_REGEX };

export function resolveAttachmentUrl(url: string): string {
  return url.startsWith('http') ? url : `${API_BASE}${url}`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseAttachments(attachment?: string | any): AttachmentInfo[] {
  if (!attachment) return [];

  if (typeof attachment !== 'string') {
    if (Array.isArray(attachment)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return attachment.map((item: any) => {
        if (typeof item === 'string') return { url: item };
        return { url: item.url, name: item.name, mime: item.mime } as AttachmentInfo;
      });
    }
    if (typeof attachment === 'object' && attachment.url) {
      return [{ url: attachment.url, name: attachment.name, mime: attachment.mime }];
    }
    return [];
  }

  if (attachment.startsWith('[') || attachment.startsWith('{')) {
    try {
      const parsed = JSON.parse(attachment);
      if (Array.isArray(parsed)) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return parsed.map((item: any) => {
          if (typeof item === 'string') return { url: item };
          return { url: item.url, name: item.name, mime: item.mime } as AttachmentInfo;
        });
      }
      if (typeof parsed === 'object' && parsed.url) {
        return [{ url: parsed.url, name: parsed.name, mime: parsed.mime }];
      }
    } catch {
      // plain string
    }
  }

  return [{ url: attachment }];
}

export function attachmentType(
  info: AttachmentInfo,
  messageType?: string,
  messageText?: string
): 'image' | 'video' | 'audio' | 'file' {
  if (messageType === 'voice') return 'audio';
  if (info.mime) {
    if (info.mime.startsWith('image/')) return 'image';
    if (info.mime.startsWith('video/')) return 'video';
    if (info.mime.startsWith('audio/')) return 'audio';
  }

  const source = `${info.name || ''} ${info.url} ${messageText || ''}`.toLowerCase();
  if (/\.(jpg|jpeg|png|gif|webp|svg|bmp|ico)(\?|$|\s)/.test(source)) return 'image';
  if (/\.(mp4|webm|mov|avi|mkv)(\?|$|\s)/.test(source)) return 'video';
  if (/\.(mp3|wav|ogg|aac|flac|m4a|webm)(\?|$|\s)/.test(source)) return 'audio';
  return 'file';
}

export function displayNameFromUser(user?: UserProfileLite | null): string {
  if (!user) return 'Пользователь';
  return user.display_name || user.username || `User #${user.id}`;
}

export function getSdpString(description: RTCSessionDescriptionInit | null | undefined): string {
  if (!description || typeof description.sdp !== 'string') return '';
  return description.sdp;
}

export function parseSdpDescription(rawValue: unknown, fallbackType: 'offer' | 'answer'): RTCSessionDescriptionInit {
  if (typeof rawValue !== 'string') {
    throw new Error(`Invalid SDP payload type (${typeof rawValue})`);
  }

  const trimmed = rawValue.trim();
  if (!trimmed) {
    throw new Error('Empty SDP payload');
  }

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as RTCSessionDescriptionInit | null;
      if (parsed && typeof parsed.sdp === 'string' && parsed.sdp.trim()) {
        const type = parsed.type === 'offer' || parsed.type === 'answer' ? parsed.type : fallbackType;
        return { type, sdp: parsed.sdp };
      }
    } catch {
      // Legacy payload may not be a valid JSON object. Fallback below handles raw SDP.
    }
  }

  return { type: fallbackType, sdp: trimmed };
}

export function normalizeSdpForInterop(rawSdp: string): string {
  let value = rawSdp.trim();
  if (!value) return '';

  value = value
    .replace(/\\r\\n/g, '\r\n')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .split('\u0000')
    .join('');

  const lines = value
    .split(/\r\n|\n|\r/)
    .map(line => line.trim())
    .filter(Boolean)
    .filter(line => /^[a-z]=/i.test(line));

  const stripped = lines.filter(line => !/^a=ssrc(?:-group)?:/i.test(line));
  const target = stripped.length > 0 ? stripped : lines;
  return target.join('\r\n') + '\r\n';
}

export async function setRemoteDescriptionSafely(
  peer: RTCPeerConnection,
  rawValue: unknown,
  fallbackType: 'offer' | 'answer'
): Promise<void> {
  const parsed = parseSdpDescription(rawValue, fallbackType);
  try {
    await peer.setRemoteDescription(new RTCSessionDescription(parsed));
    return;
  } catch (error) {
    const sdp = typeof parsed.sdp === 'string' ? parsed.sdp : '';
    const normalized = normalizeSdpForInterop(sdp);
    if (!normalized || normalized === sdp) {
      throw error;
    }
    await peer.setRemoteDescription(
      new RTCSessionDescription({
        type: parsed.type || fallbackType,
        sdp: normalized,
      })
    );
  }
}

export function serializeSdpPayload(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

export function normalizeElevatedRole(value: unknown): GroupElevatedRole | null {
  if (value === 'owner' || value === 'admin' || value === 'moderator') return value as GroupElevatedRole;
  return null;
}

export function extractParticipantRoles(conversation: Conversation | null): Record<number, GroupElevatedRole> {
  if (!conversation || conversation.type !== 'group') return {};

  const roles: Record<number, GroupElevatedRole> = {};
  const rawRoles = conversation.participant_roles || {};
  for (const [rawUserId, rawRole] of Object.entries(rawRoles)) {
    const userId = Number(rawUserId);
    const role = normalizeElevatedRole(rawRole);
    if (!Number.isFinite(userId) || userId <= 0 || !role) continue;
    roles[userId] = role;
  }

  if (conversation.creator_id && conversation.participants.includes(conversation.creator_id)) {
    roles[conversation.creator_id] = 'owner';
  }

  return roles;
}
