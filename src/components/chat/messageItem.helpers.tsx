import type { ReactNode } from 'react';

export interface AttachmentInfo {
  url: string;
  name?: string;
  mime?: string;
}

type AttachmentLike = AttachmentInfo | string;
type AttachmentPayload = AttachmentLike | AttachmentLike[] | null | undefined;

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/api\/?$/, '');
const URL_REGEX = /https?:\/\/[^\s<>"{}|\\^\x60]+/g;

export const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

export const MOOD_LABELS: Record<string, string> = {
  fun: 'Веселое',
  serious: 'Серьезное',
  calm: 'Спокойное',
  angry: 'Резкое',
  sad: 'Грустное',
};

export function resolveSrc(url: string): string {
  return url.startsWith('http') ? url : `${API_BASE}${url}`;
}

export function resolveDownloadSrc(url: string): string {
  const full = resolveSrc(url);
  if (/\/files\/\d+$/.test(url)) {
    return `${full}/download`;
  }
  return full;
}

export function getFileType(info: AttachmentInfo, messageText?: string): 'image' | 'video' | 'audio' | 'file' {
  if (info.mime) {
    if (info.mime.startsWith('image/')) return 'image';
    if (info.mime.startsWith('video/')) return 'video';
    if (info.mime.startsWith('audio/')) return 'audio';
    return 'file';
  }

  if (info.name) {
    const name = info.name.toLowerCase();
    if (/\.(jpg|jpeg|png|gif|webp|svg|bmp|ico)$/.test(name)) return 'image';
    if (/\.(mp4|webm|mov|avi|mkv)$/.test(name)) return 'video';
    if (/\.(mp3|wav|ogg|aac|flac|m4a)$/.test(name)) return 'audio';
  }

  const url = info.url.toLowerCase();
  if (/\.(jpg|jpeg|png|gif|webp|svg|bmp|ico)(\?|$)/.test(url)) return 'image';
  if (/\.(mp4|webm|mov|avi|mkv)(\?|$)/.test(url)) return 'video';
  if (/\.(mp3|wav|ogg|aac|flac|m4a)(\?|$)/.test(url)) return 'audio';

  if (messageText) {
    const normalizedMessage = messageText.toLowerCase().trim();
    if (/\.(jpg|jpeg|png|gif|webp|svg|bmp|ico)$/.test(normalizedMessage)) return 'image';
    if (/\.(mp4|webm|mov|avi|mkv)$/.test(normalizedMessage)) return 'video';
    if (/\.(mp3|wav|ogg|aac|flac|m4a)$/.test(normalizedMessage)) return 'audio';
  }

  return 'file';
}

export function getFileIcon(nameOrUrl: string): string {
  const ext = nameOrUrl.split('.').pop()?.toLowerCase() || '';
  if (ext === 'pdf') return 'bxs-file-pdf';
  if (['doc', 'docx'].includes(ext)) return 'bxs-file-doc';
  if (['xls', 'xlsx'].includes(ext)) return 'bxs-spreadsheet';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'bxs-file-archive';
  if (['ppt', 'pptx'].includes(ext)) return 'bxs-file-doc';
  if (['txt', 'md', 'json', 'csv'].includes(ext)) return 'bxs-file-txt';
  return 'bx-file';
}

export function getFileName(info: AttachmentInfo, messageText?: string): string {
  if (info.name) return info.name;
  if (messageText && /\.\w{1,10}$/.test(messageText)) return messageText;

  const parts = info.url.split('/');
  const last = parts[parts.length - 1]?.split('?')[0];
  return last || 'Файл';
}

function normalizeAttachment(item: unknown): AttachmentInfo | null {
  if (typeof item === 'string') {
    return { url: item };
  }

  if (!item || typeof item !== 'object') {
    return null;
  }

  const candidate = item as Partial<AttachmentInfo>;
  if (typeof candidate.url !== 'string') {
    return null;
  }

  return {
    url: candidate.url,
    name: typeof candidate.name === 'string' ? candidate.name : undefined,
    mime: typeof candidate.mime === 'string' ? candidate.mime : undefined,
  };
}

export function parseAttachments(attachment?: AttachmentPayload): AttachmentInfo[] {
  if (!attachment) return [];

  if (typeof attachment !== 'string') {
    if (Array.isArray(attachment)) {
      return attachment
        .map((item) => normalizeAttachment(item))
        .filter((item): item is AttachmentInfo => Boolean(item));
    }

    const normalized = normalizeAttachment(attachment);
    return normalized ? [normalized] : [];
  }

  if (attachment.startsWith('[') || attachment.startsWith('{')) {
    try {
      const parsed = JSON.parse(attachment) as unknown;

      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => normalizeAttachment(item))
          .filter((item): item is AttachmentInfo => Boolean(item));
      }

      const normalized = normalizeAttachment(parsed);
      return normalized ? [normalized] : [];
    } catch {
      return [{ url: attachment }];
    }
  }

  return [{ url: attachment }];
}

export function splitMessageAttachments(attachments: AttachmentInfo[], messageText?: string) {
  const images: AttachmentInfo[] = [];
  const nonImageAttachments: AttachmentInfo[] = [];

  for (const attachment of attachments) {
    if (getFileType(attachment, messageText) === 'image') {
      images.push(attachment);
      continue;
    }

    nonImageAttachments.push(attachment);
  }

  return {
    images,
    nonImageAttachments,
    allImageSrcs: images.map((attachment) => resolveSrc(attachment.url)),
  };
}

export function renderTextWithLinks(text: string, isOwn: boolean): ReactNode[] | string {
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  const regex = new RegExp(URL_REGEX.source, 'g');

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const url = match[0];
    parts.push(
      <a
        key={match.index}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(event) => event.stopPropagation()}
        className={`underline underline-offset-2 ${isOwn ? 'text-white/90 hover:text-white' : 'text-[#5865f2] hover:text-[#7983f5]'}`}
      >
        {url}
      </a>,
    );

    lastIndex = match.index + url.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}
