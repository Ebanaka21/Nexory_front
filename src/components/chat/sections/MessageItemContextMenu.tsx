import type { RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Message } from '../../../api/messages';
import { QUICK_EMOJIS } from '../messageItem.helpers';

interface MessageItemContextMenuProps {
  contextMenu: { x: number; y: number } | null;
  contextMenuRef: RefObject<HTMLDivElement | null>;
  message: Message;
  isOwn: boolean;
  isPinned: boolean;
  pinLoading: boolean;
  onClose: () => void;
  onReaction: (emoji: string) => void;
  onReply?: (message: Message) => void;
  onForward?: (message: Message) => void;
  onTogglePin?: (message: Message) => void;
  onEdit?: (message: Message) => void;
  onDelete?: (id: number) => void;
}

export function MessageItemContextMenu({
  contextMenu,
  contextMenuRef,
  message,
  isOwn,
  isPinned,
  pinLoading,
  onClose,
  onReaction,
  onReply,
  onForward,
  onTogglePin,
  onEdit,
  onDelete,
}: MessageItemContextMenuProps) {
  if (!contextMenu) {
    return null;
  }

  return createPortal(
    <div
      ref={contextMenuRef}
      style={{ position: 'fixed', left: contextMenu.x, top: contextMenu.y, zIndex: 9999 }}
      className="w-52 bg-[#18181c]/98 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 slide-in-from-top-1 duration-150"
    >
      <div className="flex items-center gap-0.5 px-2 pt-2 pb-1.5 border-b border-white/5">
        {QUICK_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            onClick={() => onReaction(emoji)}
            className="flex-1 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-base transition-transform hover:scale-125"
          >
            {emoji}
          </button>
        ))}
      </div>

      <div className="py-1">
        <button
          onClick={() => {
            onReply?.(message);
            onClose();
          }}
          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 transition-colors"
        >
          <i className="bx bx-reply text-[#8b9097] text-base w-4" />
          Ответить
        </button>

        <button
          onClick={() => {
            onForward?.(message);
            onClose();
          }}
          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 transition-colors"
        >
          <i className="bx bx-share text-[#8b9097] text-base w-4" />
          Переслать
        </button>

        {message.message && (
          <button
            onClick={() => {
              void navigator.clipboard.writeText(message.message);
              onClose();
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 transition-colors"
          >
            <i className="bx bx-copy text-[#8b9097] text-base w-4" />
            Копировать
          </button>
        )}

        {onTogglePin && (
          <button
            onClick={() => {
              onTogglePin(message);
              onClose();
            }}
            disabled={pinLoading}
            className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-white/5 transition-colors ${isPinned ? 'text-[#f0b232]' : 'text-[#dbdee1]'} ${pinLoading ? 'opacity-60' : ''}`}
          >
            <i className={`bx ${isPinned ? 'bxs-pin text-[#f0b232]' : 'bx-pin text-[#8b9097]'} text-base w-4`} />
            {isPinned ? 'Открепить' : 'Закрепить'}
          </button>
        )}

        {isOwn && (
          <>
            <div className="my-1 border-t border-white/5" />
            <button
              onClick={() => {
                onEdit?.(message);
                onClose();
              }}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 transition-colors"
            >
              <i className="bx bx-edit text-[#8b9097] text-base w-4" />
              Редактировать
            </button>
            <button
              onClick={() => {
                onDelete?.(message.id);
                onClose();
              }}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[#ed4245] hover:bg-white/5 transition-colors"
            >
              <i className="bx bx-trash text-[#ed4245] text-base w-4" />
              Удалить
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
