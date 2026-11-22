import { useEffect, useRef, useState } from 'react';
import type { Message, Reaction } from '../../api/messages';
import { toggleReaction } from '../../api/messages';
import { avatarGradient } from '../../utils/avatarColor';
import VoiceMessageBubble from './VoiceMessageBubble';
import {
  MOOD_LABELS,
  getFileName,
  parseAttachments,
  renderTextWithLinks,
  resolveSrc,
  splitMessageAttachments,
} from './messageItem.helpers';
import { MessageItemAttachments } from './sections/MessageItemAttachments';
import { MessageItemContextMenu } from './sections/MessageItemContextMenu';

interface MessageItemProps {
  message: Message;
  isOwn: boolean;
  currentUserId?: number;
  onEdit?: (message: Message) => void;
  onDelete?: (id: number) => void;
  onReply?: (message: Message) => void;
  onForward?: (message: Message) => void;
  onTogglePin?: (message: Message) => void;
  onReactionsUpdate?: (messageId: number, reactions: Reaction[]) => void;
  isSequence?: boolean;
  isPinned?: boolean;
  pinLoading?: boolean;
  highlighted?: boolean;
  onImageClick?: (src: string, allImages: string[]) => void;
}

export default function MessageItem({
  message,
  isOwn,
  currentUserId,
  onEdit,
  onDelete,
  onReply,
  onForward,
  onTogglePin,
  onReactionsUpdate,
  isSequence = false,
  isPinned = false,
  pinLoading = false,
  highlighted = false,
  onImageClick,
}: MessageItemProps) {
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  const openContextMenu = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    const menuWidth = 208;
    const menuHeight = 300;
    const x = event.clientX + menuWidth > window.innerWidth
      ? event.clientX - menuWidth
      : event.clientX;
    const y = event.clientY + menuHeight > window.innerHeight
      ? event.clientY - menuHeight
      : event.clientY;

    setContextMenu({
      x: Math.max(4, x),
      y: Math.max(4, y),
    });
  };

  const closeContextMenu = () => {
    setContextMenu(null);
  };

  useEffect(() => {
    if (!contextMenu) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(event.target as Node)) {
        closeContextMenu();
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [contextMenu]);

  const handleReaction = async (emoji: string) => {
    closeContextMenu();

    try {
      const result = await toggleReaction(message.id, emoji);
      onReactionsUpdate?.(message.id, result.reactions);
    } catch (error) {
      console.error('Reaction error:', error);
    }
  };

  const time = new Date(message.created_at).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const attachments = parseAttachments(message.attachment);
  const { images, nonImageAttachments, allImageSrcs } = splitMessageAttachments(attachments, message.message);

  const textIsFileName = message.type === 'file'
    && attachments.length > 0
    && attachments.some((attachment) => {
      const fileName = getFileName(attachment, message.message);
      return message.message === fileName || message.message === attachment.name;
    });

  const showText = Boolean(message.message) && !textIsFileName;
  const moodLabel = message.mood ? MOOD_LABELS[message.mood] || message.mood : null;
  const moodClass = message.mood
    ? ({
      fun: isOwn ? 'border-[#ffd166]/50' : 'border-[#ffd166]/40',
      serious: isOwn ? 'border-[#8d99ae]/50' : 'border-[#8d99ae]/40',
      calm: isOwn ? 'border-[#4cc9f0]/50' : 'border-[#4cc9f0]/40',
      angry: isOwn ? 'border-[#ef476f]/50' : 'border-[#ef476f]/40',
      sad: isOwn ? 'border-[#6a4c93]/50' : 'border-[#6a4c93]/40',
    } as Record<string, string>)[message.mood] || 'border-white/10'
    : '';

  return (
    <div className={`w-full flex ${isOwn ? 'justify-end' : 'justify-start'} ${isSequence ? 'mt-0.5' : 'mt-4'}`}>
      <div className={`relative max-w-full flex gap-3 ${isOwn ? 'flex-row-reverse' : 'flex-row'} group animate-in slide-in-from-bottom-2 duration-300 ${highlighted ? `message-pinned-focus ${isOwn ? 'message-pinned-focus--own' : 'message-pinned-focus--peer'}` : ''}`}>
        {!isOwn && (
          <div className="w-10 flex-shrink-0 flex flex-col justify-end">
            {!isSequence ? (
              <div
                className="w-10 h-10 rounded-[16px] flex items-center justify-center font-bold text-white shadow-md text-sm"
                style={{ background: avatarGradient(message.user?.username || message.user?.display_name || 'U') }}
              >
                {message.user?.username?.charAt(0).toUpperCase() || 'U'}
              </div>
            ) : (
              <div className="w-10" />
            )}
          </div>
        )}

        <div className={`max-w-[75%] md:max-w-[65%] flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
        {!isOwn && !isSequence && (
          <span className="text-xs text-[#b9bbbe] ml-1 mb-1 font-medium">
            {message.user?.display_name || message.user?.username}
          </span>
        )}

        <div className="relative group/bubble">
          <div
            onContextMenu={openContextMenu}
            onClick={openContextMenu}
            className={`
              text-[15px] leading-relaxed break-all overflow-hidden cursor-pointer min-w-[120px]
              ${images.length > 0 && !showText && nonImageAttachments.length === 0 && !message.replyTo
                ? 'bg-transparent p-0'
                : `px-4 py-2.5 ${isOwn
                  ? 'bg-[#7453D1] text-white rounded-[20px] rounded-tr-sm'
                  : 'bg-[#3f479e] text-[#dbdee1] border border-white/5 rounded-[20px] rounded-tl-sm'
                }`
              }
              ${moodClass}
            `}
          >
            {message.forwarded_from && (
              <div className={`mb-2 text-[11px] font-semibold ${isOwn ? 'text-white/70' : 'text-[#b9bbbe]'}`}>
                <i className="bx bx-share-alt mr-1" />
                Переслано{message.forwarded_from?.username ? ` от @${message.forwarded_from.username}` : ''}
              </div>
            )}

            {moodLabel && (
              <div className={`mb-2 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${isOwn ? 'bg-white/15 text-white/85' : 'bg-black/20 text-[#d2d6ff]'}`}>
                {moodLabel}
              </div>
            )}

            {message.replyTo && (
              <div className={`mb-2 pl-3 border-l-2 rounded-sm py-1 cursor-pointer ${isOwn ? 'border-white/50 bg-white/10' : 'border-[#5865f2] bg-[#5865f2]/10'}`}>
                <p className={`text-xs font-semibold ${isOwn ? 'text-white/80' : 'text-[#5865f2]'}`}>
                  {message.replyTo.user?.display_name || message.replyTo.user?.username || 'User'}
                </p>
                <p className={`text-xs truncate max-w-[250px] ${isOwn ? 'text-white/60' : 'text-[#b9bbbe]'}`}>
                  {message.replyTo.attachment ? '📎 Файл' : message.replyTo.message}
                </p>
              </div>
            )}

            {message.type === 'voice' && attachments.length > 0 && (
              <VoiceMessageBubble
                src={resolveSrc(attachments[0].url)}
                durationMs={message.voice_duration || 0}
                waveform={message.voice_waveform}
                isOwn={isOwn}
              />
            )}

            {message.type === 'call' && (
              <div className={`flex items-center gap-2 py-1 ${isOwn ? 'text-white/80' : 'text-[#b9bbbe]'}`}>
                <i className={`bx bx-phone text-lg ${message.voice_duration ? 'text-[#3ba55c]' : 'text-[#ed4245]'}`} />
                <span className="text-sm">{message.message}</span>
              </div>
            )}

            <MessageItemAttachments
              images={message.type === 'voice' ? [] : images}
              nonImageAttachments={message.type === 'voice' ? [] : nonImageAttachments}
              messageText={message.message}
              isOwn={isOwn}
              showText={showText}
              allImageSrcs={allImageSrcs}
              onImageClick={onImageClick}
            />

            {showText && (
              <span>{renderTextWithLinks(message.message, isOwn)}</span>
            )}

            {message.link_preview && message.link_preview.title && (
              <a
                href={message.link_preview.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => event.stopPropagation()}
                className={`block mt-2 rounded-xl overflow-hidden border transition-colors ${
                  isOwn
                    ? 'border-black/20 bg-black/[0.22] hover:bg-black/[0.30]'
                    : 'border-white/5 bg-black/20 hover:bg-black/30'
                }`}
              >
                {message.link_preview.image && (
                  <div className="w-full max-h-[180px] overflow-hidden">
                    <img
                      src={message.link_preview.image}
                      alt=""
                      className="w-full h-full object-cover"
                      loading="lazy"
                      onError={(event) => {
                        (event.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  </div>
                )}
                <div className="px-3 py-2">
                  {message.link_preview.site_name && (
                    <p className={`text-[10px] font-semibold uppercase tracking-wider mb-0.5 ${isOwn ? 'text-white/40' : 'text-[#5865f2]'}`}>
                      {message.link_preview.site_name}
                    </p>
                  )}
                  {!message.link_preview.site_name && message.link_preview.domain && (
                    <p className={`text-[10px] font-semibold uppercase tracking-wider mb-0.5 ${isOwn ? 'text-white/40' : 'text-[#949ba4]'}`}>
                      {message.link_preview.domain}
                    </p>
                  )}
                  <p className={`text-sm font-semibold leading-snug line-clamp-2 ${isOwn ? 'text-white/90' : 'text-white'}`}>
                    {message.link_preview.title}
                  </p>
                  {message.link_preview.description && (
                    <p className={`text-xs mt-0.5 line-clamp-2 ${isOwn ? 'text-white/50' : 'text-[#b9bbbe]'}`}>
                      {message.link_preview.description}
                    </p>
                  )}
                </div>
              </a>
            )}

          </div>
          <div className={`flex items-center gap-1 ${isOwn ? 'justify-end pr-1' : 'justify-start pl-1'}`}>
            <span className="text-[10px] text-[#949ba4] inline-flex items-center gap-0.5">
              {isPinned && (
                <i className="bx bxs-pin text-[11px] text-[#8f7cff]" title="Закреплено" />
              )}
              {message.is_edited && <span>(ред.)</span>}
              {time}
              {isOwn && (
                message.is_read
                  ? <i className="bx bx-check-double text-sm text-[#5865f2]" title="Прочитано" />
                  : <i className="bx bx-check text-sm text-[#949ba4]" title="Доставлено" />
              )}
            </span>
          </div>

          <MessageItemContextMenu
            contextMenu={contextMenu}
            contextMenuRef={contextMenuRef}
            message={message}
            isOwn={isOwn}
            isPinned={isPinned}
            pinLoading={pinLoading}
            onClose={closeContextMenu}
            onReaction={handleReaction}
            onReply={onReply}
            onForward={onForward}
            onTogglePin={onTogglePin}
            onEdit={onEdit}
            onDelete={onDelete}
          />

          {message.reactions && message.reactions.length > 0 && (
            <div className={`flex flex-wrap gap-1 mt-1 ${isOwn ? 'justify-end' : 'justify-start'}`}>
              {message.reactions.map((reaction) => {
                const isMine = reaction.users.some((user) => user.user_id === currentUserId);

                return (
                  <button
                    key={reaction.emoji}
                    onClick={(event) => {
                      event.stopPropagation();
                      void handleReaction(reaction.emoji);
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors ${
                      isMine
                        ? 'bg-[#5865f2]/20 border-[#5865f2]/50 text-[#5865f2]'
                        : 'bg-white/5 border-white/10 text-[#b9bbbe] hover:bg-white/10'
                    }`}
                  >
                    <span>{reaction.emoji}</span>
                    <span>{reaction.count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  </div>
  );
}
