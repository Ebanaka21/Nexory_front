import type { Conversation } from '../../api/conversations';
import type { Message } from '../../api/messages';
import { avatarGradient } from '../../utils/avatarColor';

interface DialogSearchPanelProps {
  value: string;
  statusText: string;
  placeholder: string;
  onChange: (value: string) => void;
  onClose: () => void;
}

export function DialogSearchPanel({
  value,
  statusText,
  placeholder,
  onChange,
  onClose,
}: DialogSearchPanelProps) {
  return (
    <div className="px-6 py-3 border-b border-white/5 bg-[#0f0f11]/80">
      <div className="flex items-center gap-2">
        <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
          <i className="bx bx-search text-[#949ba4]" />
          <input
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            className="flex-1 bg-transparent outline-none text-sm text-white placeholder-[#6d727a]"
          />
        </div>
        <button
          onClick={onClose}
          className="w-9 h-9 rounded-xl hover:bg-white/10 text-[#949ba4] hover:text-white transition-colors"
        >
          <i className="bx bx-x text-xl" />
        </button>
      </div>
      <p className="text-[11px] text-[#7e838c] mt-1 ml-1">{statusText}</p>
    </div>
  );
}

interface PinnedBarProps {
  count: number;
  activeIndex: number;
  titleText: string;
  previewText: string;
  onCycle: () => void;
  onDismiss: () => void;
}

export function PinnedBar({
  count,
  activeIndex,
  titleText,
  previewText,
  onCycle,
  onDismiss,
}: PinnedBarProps) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-2.5 border-b border-white/5 bg-[#0f0f11]/80 hover:bg-white/[0.03] transition-colors cursor-pointer select-none"
      onClick={onCycle}
    >
      <div className="flex flex-col gap-[3px] shrink-0">
        {Array.from({ length: Math.min(count, 4) }).map((_, index) => (
          <div
            key={index}
            className="w-[3px] rounded-full transition-all duration-300"
            style={{
              height: index === activeIndex % Math.min(count, 4) ? 14 : 5,
              background: index === activeIndex % Math.min(count, 4) ? '#5865f2' : 'rgba(255,255,255,0.2)',
            }}
          />
        ))}
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-semibold text-[#5865f2] leading-none mb-0.5">{titleText}</p>
        <p className="text-[13px] text-[#c9cdd3] truncate leading-snug">{previewText}</p>
      </div>

      <button
        onClick={(event) => {
          event.stopPropagation();
          onDismiss();
        }}
        className="shrink-0 w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-[#6b7280] hover:text-white transition-colors"
      >
        <i className="bx bx-x text-lg" />
      </button>
    </div>
  );
}

interface DialogForwardModalLabels {
  title: string;
  filePreview: string;
  searchPlaceholder: string;
  loadingText: string;
  emptyText: string;
  defaultUserName: string;
  fallbackConversationPrefix: string;
  groupTypeLabel: string;
  directTypeLabel: string;
}

interface DialogForwardModalProps {
  forwardingMessage: Message | null;
  forwardTargets: Conversation[];
  forwardLoading: boolean;
  forwardSearch: string;
  labels: DialogForwardModalLabels;
  onClose: () => void;
  onSearchChange: (value: string) => void;
  onForwardToConversation: (conversationId: number) => void;
}

export function DialogForwardModal({
  forwardingMessage,
  forwardTargets,
  forwardLoading,
  forwardSearch,
  labels,
  onClose,
  onSearchChange,
  onForwardToConversation,
}: DialogForwardModalProps) {
  if (!forwardingMessage) {
    return null;
  }

  const filteredTargets = forwardTargets.filter((target) => {
    const query = forwardSearch.trim().toLowerCase();
    return !query || (target.name || '').toLowerCase().includes(query);
  });

  return (
    <div
      className="absolute inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-[#111115] border border-white/[0.08] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="px-5 pt-5 pb-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-white font-semibold text-base">{labels.title}</span>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full hover:bg-white/10 text-[#6b7280] hover:text-white transition flex items-center justify-center"
            >
              <i className="bx bx-x text-xl" />
            </button>
          </div>

          <div className="mt-2 px-3 py-2 bg-white/[0.04] border border-white/5 rounded-xl">
            <p className="text-[#5865f2] text-[11px] font-semibold mb-0.5">
              {forwardingMessage.user?.display_name || forwardingMessage.user?.username || labels.defaultUserName}
            </p>
            <p className="text-[#9ca3af] text-xs truncate">
              {forwardingMessage.message || (forwardingMessage.attachment ? labels.filePreview : '...')}
            </p>
          </div>
        </div>

        <div className="px-5 pb-3">
          <div className="flex items-center gap-2 bg-white/[0.06] border border-white/[0.06] rounded-xl px-3 py-2">
            <i className="bx bx-search text-[#6b7280] text-lg shrink-0" />
            <input
              autoFocus
              type="text"
              value={forwardSearch}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder={labels.searchPlaceholder}
              className="flex-1 bg-transparent text-sm text-white placeholder-[#6b7280] outline-none"
            />
          </div>
        </div>

        <div className="pb-4 max-h-[320px] overflow-y-auto custom-scrollbar px-2">
          {forwardLoading ? (
            <div className="py-10 flex flex-col items-center gap-2 text-[#6b7280]">
              <i className="bx bx-loader-alt bx-spin text-2xl" />
              <span className="text-sm">{labels.loadingText}</span>
            </div>
          ) : !filteredTargets.length ? (
            <div className="py-10 text-center text-[#6b7280] text-sm">{labels.emptyText}</div>
          ) : (
            filteredTargets.map((target) => {
              const targetName = target.name || `${labels.fallbackConversationPrefix}${target.id}`;
              const isGroup = target.type === 'group';

              return (
                <button
                  key={target.id}
                  onClick={() => onForwardToConversation(target.id)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-white/[0.06] transition-colors group"
                >
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-white text-sm shrink-0"
                    style={{ background: avatarGradient(targetName) }}
                  >
                    {isGroup ? <i className="bx bx-group text-lg" /> : targetName.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-sm text-white font-medium truncate">{targetName}</p>
                    <p className="text-[11px] text-[#6b7280]">
                      {isGroup ? labels.groupTypeLabel : labels.directTypeLabel}
                    </p>
                  </div>
                  <i className="bx bx-send text-[#5865f2] text-lg opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
