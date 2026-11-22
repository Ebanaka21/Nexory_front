import type { RefObject } from 'react';
import { avatarGradient } from '../../../utils/avatarColor';

interface DialogHeaderProps {
  avatarUrl?: string | null;
  displayName: string;
  presenceText: string;
  isMuted: boolean | undefined;
  isPinned: boolean | undefined;
  isArchived: boolean | undefined;
  isPeerOnline: boolean;
  showCallButton: boolean;
  callDisabled: boolean;
  showMenu: boolean;
  menuRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onOpenInfo: () => void;
  onStartCall: () => void;
  onToggleMenu: () => void;
  onOpenSearch: () => void;
  onTogglePin: () => void;
  onToggleArchive: () => void;
  onToggleMute: () => void;
  onClearHistory: () => void;
}

export function DialogHeader({
  avatarUrl,
  displayName,
  presenceText,
  isMuted,
  isPinned,
  isArchived,
  isPeerOnline,
  showCallButton,
  callDisabled,
  showMenu,
  menuRef,
  onClose,
  onOpenInfo,
  onStartCall,
  onToggleMenu,
  onOpenSearch,
  onTogglePin,
  onToggleArchive,
  onToggleMute,
  onClearHistory,
}: DialogHeaderProps) {
  return (
    <div className="h-[72px] px-6 flex items-center justify-between bg-black/40 backdrop-blur-xl border-b border-white/5 z-20 shrink-0">
      <div className="flex items-center gap-4">
        <button onClick={onClose} className="md:hidden text-[#b9bbbe] hover:text-white transition-colors">
          <i className="bx bx-chevron-left text-3xl" />
        </button>

        <div className="flex items-center gap-3 cursor-pointer group" onClick={onOpenInfo}>
          <div className="relative">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover" />
            ) : (
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-white text-lg"
                style={{ background: avatarGradient(displayName) }}
              >
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
            {isPeerOnline && (
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-[#3ba55c] border-[2px] border-[#111111] rounded-full" />
            )}
          </div>
          <div>
            <h2 className="font-bold text-white transition-colors group-hover:text-[#5865f2] flex items-center gap-1.5">
              <span>{displayName}</span>
              {isMuted && (
                <i
                  className="bx bx-bell-off text-[14px] text-[#8b9097]"
                  title="Уведомления отключены"
                />
              )}
            </h2>
            <p className="text-xs text-[#949ba4]">{presenceText}</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1">
        {showCallButton && (
          <button
            onClick={onStartCall}
            disabled={callDisabled}
            className="w-10 h-10 rounded-full hover:bg-white/5 text-[#b9bbbe] hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center"
            title="Голосовой звонок"
          >
            <i className="bx bxs-phone text-xl" />
          </button>
        )}
        <div className="relative" ref={menuRef}>
          <button
            onClick={onToggleMenu}
            className={`w-10 h-10 rounded-full hover:bg-white/5 transition flex items-center justify-center ${
              showMenu ? 'bg-white/10 text-white' : 'text-[#b9bbbe] hover:text-white'
            }`}
          >
            <i className="bx bx-dots-vertical-rounded text-xl" />
          </button>
          {showMenu && (
            <div className="absolute right-0 top-full mt-2 w-56 bg-[#161618]/90 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-200">
              <button
                onClick={onOpenSearch}
                className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3"
              >
                <i className="bx bx-search" /> Поиск в чате
              </button>
              <button
                onClick={onTogglePin}
                className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3"
              >
                <i className="bx bx-pin" /> {isPinned ? 'Открепить чат' : 'Закрепить чат'}
              </button>
              <button
                onClick={onToggleArchive}
                className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3"
              >
                <i className="bx bx-archive-in" /> {isArchived ? 'Вернуть из архива' : 'В архив'}
              </button>
              <button
                onClick={onToggleMute}
                className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3"
              >
                <i className={`bx ${isMuted ? 'bx-bell' : 'bx-bell-off'}`} /> {isMuted ? 'Включить звук' : 'Отключить звук'}
              </button>
              <div className="h-px bg-white/5 my-1 mx-2" />
              <button
                onClick={onClearHistory}
                className="w-full text-left px-4 py-2.5 text-sm text-[#f23f43] hover:bg-[#f23f43]/10 flex items-center gap-3"
              >
                <i className="bx bx-trash" /> Очистить историю
              </button>
            </div>
          )}
        </div>

        <button
          onClick={onClose}
          className="hidden md:flex w-10 h-10 rounded-full hover:bg-white/5 text-[#b9bbbe] hover:text-white transition items-center justify-center"
        >
          <i className="bx bx-x text-2xl" />
        </button>
      </div>
    </div>
  );
}
