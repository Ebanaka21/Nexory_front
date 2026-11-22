import type { ClipboardEvent, KeyboardEvent, ReactNode, RefObject } from 'react';
import type { Message } from '../../../api/messages';

interface MoodOption {
  key: string;
  label: string;
  icon: string;
}

interface DialogComposerProps {
  attachMenuRef: RefObject<HTMLDivElement | null>;
  moodMenuRef: RefObject<HTMLDivElement | null>;
  inputRef: RefObject<HTMLInputElement | null>;
  chatActivity: { username: string; kind: 'typing' | 'recording' } | null;
  editingMessage: Message | null;
  replyTo: Message | null;
  selectedMood?: string;
  moodOptions: MoodOption[];
  showAttachMenu: boolean;
  showMoodMenu: boolean;
  uploading: boolean;
  inputText: string;
  onToggleAttachMenu: () => void;
  onOpenPhotos: () => void;
  onOpenFiles: () => void;
  onInputChange: (value: string) => void;
  onInputKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLInputElement>) => void;
  onToggleMoodMenu: () => void;
  onSelectMood: (moodKey: string) => void;
  onClearMood: () => void;
  onCancelEdit: () => void;
  onCancelReply: () => void;
  onSendMessage: () => void;
  actionSlot: ReactNode;
}

export function DialogComposer({
  attachMenuRef,
  moodMenuRef,
  inputRef,
  chatActivity,
  editingMessage,
  replyTo,
  selectedMood,
  moodOptions,
  showAttachMenu,
  showMoodMenu,
  uploading,
  inputText,
  onToggleAttachMenu,
  onOpenPhotos,
  onOpenFiles,
  onInputChange,
  onInputKeyDown,
  onPaste,
  onToggleMoodMenu,
  onSelectMood,
  onClearMood,
  onCancelEdit,
  onCancelReply,
  onSendMessage,
  actionSlot,
}: DialogComposerProps) {
  return (
    <div className="p-4 md:p-6 pt-2 shrink-0">
      {chatActivity && (
        <div className="px-4 pb-1 text-xs text-[#949ba4] animate-in fade-in duration-200">
          <span className="font-medium text-[#b9bbbe]">{chatActivity.username}</span>{' '}
          {chatActivity.kind === 'typing' ? 'печатает' : 'записывает голосовое'}
          <span className="inline-flex ml-0.5">
            <span className="animate-bounce [animation-delay:0ms]">.</span>
            <span className="animate-bounce [animation-delay:150ms]">.</span>
            <span className="animate-bounce [animation-delay:300ms]">.</span>
          </span>
        </div>
      )}

      {editingMessage && (
        <div className="mx-2 mb-1 px-4 py-2.5 bg-[#1e1f22]/90 backdrop-blur-md border border-white/5 rounded-t-[20px] flex items-center gap-3 animate-in slide-in-from-bottom-2 duration-150">
          <div className="w-1 h-10 bg-[#f0b232] rounded-full shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-[#f0b232] flex items-center gap-1.5">
              <i className="bx bx-edit-alt text-sm" />
              Редактирование
            </p>
            <p className="text-sm text-[#b9bbbe] truncate">{editingMessage.message}</p>
          </div>
          <button
            onClick={onCancelEdit}
            className="w-8 h-8 rounded-full hover:bg-white/10 text-[#b9bbbe] hover:text-white transition flex items-center justify-center shrink-0"
          >
            <i className="bx bx-x text-xl" />
          </button>
        </div>
      )}

      {replyTo && (
        <div className="mx-2 mb-1 px-4 py-2.5 bg-[#1e1f22]/90 backdrop-blur-md border border-white/5 rounded-t-[20px] flex items-center gap-3 animate-in slide-in-from-bottom-2 duration-150">
          <div className="w-1 h-10 bg-[#5865f2] rounded-full shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-[#5865f2]">
              {replyTo.user?.display_name || replyTo.user?.username || 'User'}
            </p>
            <p className="text-sm text-[#b9bbbe] truncate">
              {replyTo.attachment ? 'Файл' : replyTo.message}
            </p>
          </div>
          <button
            onClick={onCancelReply}
            className="w-8 h-8 rounded-full hover:bg-white/10 text-[#b9bbbe] hover:text-white transition flex items-center justify-center shrink-0"
          >
            <i className="bx bx-x text-xl" />
          </button>
        </div>
      )}

      {selectedMood && (
        <div className="mx-2 mb-1 px-3 py-1.5 bg-[#1e1f22]/70 border border-white/5 rounded-[14px] flex items-center justify-between">
          <span className="text-xs text-[#d4d8de]">
            Настроение сообщения: {moodOptions.find((mood) => mood.key === selectedMood)?.label || selectedMood}
          </span>
          <button
            onClick={onClearMood}
            className="w-6 h-6 rounded-full hover:bg-white/10 text-[#949ba4] hover:text-white transition-colors"
          >
            <i className="bx bx-x text-sm" />
          </button>
        </div>
      )}

      <div
        className={`bg-[#1e1f22]/60 backdrop-blur-md border border-white/5 ${
          replyTo || editingMessage ? 'rounded-b-[24px] rounded-t-none border-t-0' : 'rounded-[24px]'
        } p-2 flex items-end gap-2 shadow-lg relative z-20`}
      >
        <div className="relative" ref={attachMenuRef}>
          <button
            onClick={onToggleAttachMenu}
            disabled={uploading}
            className={`w-10 h-10 rounded-full hover:bg-white/10 transition flex items-center justify-center mb-0.5 ${
              showAttachMenu ? 'bg-white/10 text-white' : 'text-[#b9bbbe] hover:text-white'
            }`}
          >
            <i className={`bx ${uploading ? 'bx-loader-alt bx-spin' : 'bx-plus'} text-2xl`} />
          </button>
          {showAttachMenu && (
            <div className="absolute left-0 bottom-full mb-3 w-56 bg-[#111113]/95 backdrop-blur-2xl border border-white/[0.08] rounded-2xl shadow-2xl shadow-black/40 py-2 z-50 animate-in fade-in slide-in-from-bottom-2 zoom-in-95 duration-200">
              <p className="px-4 py-1 text-[11px] font-semibold text-[#949ba4] uppercase tracking-wider">Прикрепить</p>
              <button
                onClick={onOpenPhotos}
                className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-[#5865f2]/10 hover:text-white flex items-center gap-3 transition-colors"
              >
                <div className="w-8 h-8 rounded-xl bg-[#5865f2]/15 flex items-center justify-center shrink-0">
                  <i className="bx bx-image text-lg text-[#5865f2]" />
                </div>
                <div>
                  <span className="font-medium">Фото и видео</span>
                  <p className="text-[11px] text-[#949ba4]">JPG, PNG, MP4, GIF...</p>
                </div>
              </button>
              <button
                onClick={onOpenFiles}
                className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-[#3ba55c]/10 hover:text-white flex items-center gap-3 transition-colors"
              >
                <div className="w-8 h-8 rounded-xl bg-[#3ba55c]/15 flex items-center justify-center shrink-0">
                  <i className="bx bx-file text-lg text-[#3ba55c]" />
                </div>
                <div>
                  <span className="font-medium">Файл</span>
                  <p className="text-[11px] text-[#949ba4]">Word, PDF, ZIP и другие</p>
                </div>
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 py-2.5">
          <input
            ref={inputRef}
            type="text"
            value={inputText}
            onChange={(event) => onInputChange(event.target.value)}
            onKeyDown={onInputKeyDown}
            onPaste={onPaste}
            placeholder={uploading ? 'Загрузка файлов...' : 'Написать сообщение...'}
            disabled={uploading}
            className="w-full bg-transparent text-white placeholder-[#686b74] outline-none max-h-32 font-medium"
          />
        </div>

        <div className="relative" ref={moodMenuRef}>
          <button
            onClick={onToggleMoodMenu}
            className={`w-10 h-10 rounded-full hover:bg-white/10 transition flex items-center justify-center mb-0.5 ${
              selectedMood ? 'text-[#ffd166]' : 'text-[#b9bbbe] hover:text-white'
            }`}
            title="Настроение сообщения"
          >
            <i className="bx bx-palette text-2xl" />
          </button>
          {showMoodMenu && (
            <div className="absolute right-0 bottom-full mb-3 w-44 bg-[#111113]/95 backdrop-blur-2xl border border-white/[0.08] rounded-2xl shadow-2xl py-2 z-50 animate-in fade-in slide-in-from-bottom-2 zoom-in-95 duration-200">
              <p className="px-3 py-1 text-[10px] font-semibold text-[#949ba4] uppercase tracking-wider">Mood</p>
              {moodOptions.map((mood) => (
                <button
                  key={mood.key}
                  onClick={() => onSelectMood(mood.key)}
                  className={`w-full text-left px-3 py-2 text-sm flex items-center gap-2 hover:bg-white/5 ${
                    selectedMood === mood.key ? 'text-white' : 'text-[#dbdee1]'
                  }`}
                >
                  <span>{mood.icon}</span>
                  <span>{mood.label}</span>
                </button>
              ))}
              <button
                onClick={onClearMood}
                className="w-full text-left px-3 py-2 text-sm text-[#949ba4] hover:bg-white/5"
              >
                Без настроения
              </button>
            </div>
          )}
        </div>

        {inputText.trim() ? (
          <button
            onClick={onSendMessage}
            disabled={uploading}
            className="w-10 h-10 rounded-full bg-[#5865f2] hover:bg-[#4752c4] disabled:bg-[#3f4147] disabled:text-[#72767d] text-white transition shadow-lg shadow-[#5865f2]/20 flex items-center justify-center mb-0.5"
          >
            <i className="bx bxs-send text-xl ml-0.5" />
          </button>
        ) : (
          actionSlot
        )}
      </div>
    </div>
  );
}
