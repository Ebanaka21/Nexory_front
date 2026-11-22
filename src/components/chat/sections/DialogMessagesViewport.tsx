import type { RefObject } from 'react';
import type { Message, Reaction } from '../../../api/messages';
import MessageItem from '../MessageItem';

interface DialogMessagesViewportProps {
  conversationKey: number | null;
  containerRef: RefObject<HTMLDivElement | null>;
  showSearch: boolean;
  searchQuery: string;
  hasMore: boolean;
  loading: boolean;
  page: number;
  displayedMessages: Message[];
  currentUserId: number;
  pinnedIds: Set<number>;
  pinLoadingIds: number[];
  displayName: string;
  highlightedMessageId?: number | null;
  onLoadMore: () => void;
  onEdit: (message: Message) => void;
  onDelete: (messageId: number) => void;
  onReply: (message: Message) => void;
  onForward: (message: Message) => void;
  onTogglePin: (message: Message) => void;
  onReactionsUpdate: (messageId: number, reactions: Reaction[]) => void;
  onImageClick: (src: string, allImages: string[]) => void;
}

export function DialogMessagesViewport({
  conversationKey,
  containerRef,
  showSearch,
  searchQuery,
  hasMore,
  loading,
  page,
  displayedMessages,
  currentUserId,
  pinnedIds,
  pinLoadingIds,
  displayName,
  highlightedMessageId,
  onLoadMore,
  onEdit,
  onDelete,
  onReply,
  onForward,
  onTogglePin,
  onReactionsUpdate,
  onImageClick,
}: DialogMessagesViewportProps) {
  return (
    <div
      key={conversationKey ?? 'conversation'}
      ref={containerRef}
      onScroll={() => {
        if (showSearch && searchQuery.trim()) return;
        const element = containerRef.current;
        if (element && element.scrollHeight + element.scrollTop - element.clientHeight < 1 && hasMore && !loading) {
          onLoadMore();
        }
      }}
      className="flex-1 overflow-y-auto px-4 md:px-8 py-4 flex flex-col-reverse custom-scrollbar bg-transparent animate-fade-in"
    >
      {loading && page === 1 && !(showSearch && searchQuery.trim()) ? (
        <div className="text-center py-10 text-[#555]">Загрузка истории...</div>
      ) : displayedMessages.length > 0 ? (
        <>
          {displayedMessages.map((message, index) => {
            const previousMessage = displayedMessages[index + 1];
            const isSequence = previousMessage
              && previousMessage.user_id === message.user_id
              && new Date(message.created_at).getTime() - new Date(previousMessage.created_at).getTime() < 60000;
            const messageKey = `${message.id ?? 'msg'}-${message.created_at ?? 'created'}-${index}`;

            return (
              <div
                key={messageKey}
                data-message-id={message.id}
                className="transition-all duration-500"
              >
                <MessageItem
                  message={message}
                  isOwn={message.user_id === currentUserId}
                  currentUserId={currentUserId}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onReply={onReply}
                  onForward={onForward}
                  onTogglePin={onTogglePin}
                  onReactionsUpdate={onReactionsUpdate}
                  isSequence={Boolean(isSequence)}
                  isPinned={pinnedIds.has(message.id)}
                  pinLoading={pinLoadingIds.includes(message.id)}
                  highlighted={highlightedMessageId === message.id}
                  onImageClick={onImageClick}
                />
              </div>
            );
          })}
          {loading && page > 1 && !(showSearch && searchQuery.trim()) && (
            <div className="text-center py-2 text-[#555] text-xs">Загрузка старых сообщений...</div>
          )}
        </>
      ) : (
        <div className="h-full flex flex-col items-center justify-center opacity-40">
          <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-4">
            <i className="bx bxs-hand text-4xl text-[#5865f2]" />
          </div>
          <p className="text-white font-medium">Помашите рукой!</p>
          <p className="text-sm">Начните общение с {displayName}</p>
        </div>
      )}
    </div>
  );
}
