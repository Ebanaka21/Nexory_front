import { useCallback, useEffect, useState } from 'react';
import {
  createDirectConversation,
  createGroupConversation,
  getConversations,
  updateConversationPreferences,
  type Conversation,
} from '../../../api/conversations';
import type { Friend } from '../../../contexts/FriendsContext';
import type { SortMode } from '../dialogs.types';
import { sortConversationList } from '../dialogs.helpers';

type SubscribeFn = (
  event:
    | 'message:new'
    | 'message:deleted'
    | 'messages:cleared'
    | 'conversation:preferences_updated'
    | 'conversation:deleted',
  callback: (payload: unknown) => void,
) => (() => void) | void;

interface UseDialogsListParams {
  currentUserId: number;
  selectedConversationId: number | null;
  sortMode: SortMode;
  subscribe: SubscribeFn;
  onRememberSender: (senderId: number, senderUsername: string) => void;
}

export function useDialogsList({
  currentUserId,
  selectedConversationId,
  sortMode,
  subscribe,
  onRememberSender,
}: UseDialogsListParams) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const mergeConversationSnapshot = useCallback((current: Conversation, incoming: Conversation): Conversation => ({
    ...current,
    ...incoming,
    avatar: incoming.avatar ?? current.avatar,
    name: incoming.name ?? current.name,
    description: incoming.description ?? current.description,
    participants: incoming.participants ?? current.participants,
    participant_count: incoming.participant_count ?? current.participant_count,
    participant_roles: incoming.participant_roles ?? current.participant_roles,
    current_user_role: incoming.current_user_role ?? current.current_user_role,
    creator_id: incoming.creator_id ?? current.creator_id,
    last_message: incoming.last_message ?? current.last_message,
    last_message_at: incoming.last_message_at ?? current.last_message_at,
    unread_count: incoming.unread_count ?? current.unread_count,
    is_pinned: incoming.is_pinned ?? current.is_pinned,
    is_archived: incoming.is_archived ?? current.is_archived,
    is_muted: incoming.is_muted ?? current.is_muted,
    muted_until: incoming.muted_until !== undefined ? incoming.muted_until : current.muted_until,
  }), []);

  useEffect(() => {
    const loadConversations = async () => {
      try {
        setLoading(true);
        const data = await getConversations();
        const uniqueData = data.filter((conv, index, self) => index === self.findIndex(item => item.id === conv.id));
        setConversations(sortConversationList(uniqueData, sortMode));
      } catch (error) {
        console.error('Error loading conversations:', error);
      } finally {
        setLoading(false);
      }
    };

    void loadConversations();
  }, [sortMode]);

  useEffect(() => {
    if (!subscribe || !currentUserId) return;

    const unsubscribe = subscribe('message:new', payload => {
      const data = payload as Record<string, unknown>;
      const convId = Number(data.conversation_id);
      const msgText = String(data.message ?? '');
      const msgAttachment = typeof data.attachment === 'string' ? data.attachment : undefined;
      const msgType = typeof data.type === 'string' ? data.type : undefined;
      const createdAt = typeof data.created_at === 'string' ? data.created_at : new Date().toISOString();
      const senderId = Number(data.user_id);
      const senderUsername = typeof (data.user as { username?: unknown } | undefined)?.username === 'string'
        ? String((data.user as { username?: string }).username)
        : '';

      if (senderId && senderId !== currentUserId) {
        onRememberSender(senderId, senderUsername);
      }

      setConversations(prev => {
        const updated = prev.map(conv => {
          if (conv.id !== convId) return conv;

          const isOtherUser = senderId !== currentUserId;
          const isChatOpen = selectedConversationId === convId;
          return {
            ...conv,
            last_message: {
              id: Number(data.id),
              text: msgText,
              attachment: msgAttachment,
              type: msgType,
              sender: { id: senderId, username: senderUsername },
              created_at: createdAt,
            },
            last_message_at: createdAt,
            unread_count: isOtherUser && !isChatOpen
              ? (conv.unread_count || 0) + 1
              : conv.unread_count,
          };
        });

        return sortConversationList(updated, sortMode);
      });
    });

    const unsubMessageDeleted = subscribe('message:deleted', payload => {
      const data = payload as Record<string, unknown>;
      const convId = Number(data.conversation_id);
      const deletedMessageId = Number(data.message_id);

      setConversations(prev => prev.map(conv => {
        const isTrackedLastMessage = conv.last_message?.id === deletedMessageId;
        const hasUnknownOptimisticId = conv.last_message?.id === 0;
        if (conv.id === convId && (isTrackedLastMessage || hasUnknownOptimisticId)) {
          const lastMessage = data.last_message as Record<string, unknown> | undefined;
          const nextSender = (lastMessage?.sender as {
            id: number;
            username: string;
            display_name?: string;
          } | undefined) || { id: 0, username: '' };
          if (lastMessage) {
            return {
              ...conv,
              last_message: {
                id: Number(lastMessage.id),
                text: String(lastMessage.text ?? ''),
                attachment: typeof lastMessage.attachment === 'string' ? lastMessage.attachment : undefined,
                type: typeof lastMessage.type === 'string' ? lastMessage.type : undefined,
                sender: nextSender,
                created_at: typeof lastMessage.created_at === 'string' ? lastMessage.created_at : '',
              },
              last_message_at: typeof lastMessage.created_at === 'string' ? lastMessage.created_at : undefined,
            };
          }

          if (isTrackedLastMessage) {
            return { ...conv, last_message: undefined, last_message_at: undefined };
          }
        }
        return conv;
      }));
    });

    const unsubMessagesCleared = subscribe('messages:cleared', payload => {
      const data = payload as Record<string, unknown>;
      const convId = Number(data.conversation_id);
      setConversations(prev => prev.map(conv => (
        conv.id === convId ? { ...conv, last_message: undefined } : conv
      )));
    });

    const unsubConvPrefsUpdated = subscribe('conversation:preferences_updated', payload => {
      const data = payload as Record<string, unknown>;
      const convId = Number(data.conversation_id);
      if (!Number.isFinite(convId) || convId <= 0) return;

      const nextPrefs = {
        is_pinned: Boolean(data.is_pinned),
        is_archived: Boolean(data.is_archived),
        is_muted: Boolean(data.is_muted),
        muted_until: (data.muted_until as string | null | undefined) ?? null,
      };

      setConversations(prev => sortConversationList(
        prev.map(conv => (conv.id === convId ? { ...conv, ...nextPrefs } : conv)),
        sortMode,
      ));
    });

    const unsubConvDeleted = subscribe('conversation:deleted', payload => {
      const data = payload as Record<string, unknown>;
      const convId = Number(data.conversation_id);
      setConversations(prev => prev.filter(conv => conv.id !== convId));
    });

    return () => {
      unsubscribe?.();
      unsubMessageDeleted?.();
      unsubMessagesCleared?.();
      unsubConvPrefsUpdated?.();
      unsubConvDeleted?.();
    };
  }, [currentUserId, onRememberSender, selectedConversationId, sortMode, subscribe]);

  useEffect(() => {
    if (!selectedConversationId) return;

    setConversations(prev => {
      const target = prev.find(conv => conv.id === selectedConversationId);
      if (!target || !target.unread_count) return prev;
      return prev.map(conv => (
        conv.id === selectedConversationId ? { ...conv, unread_count: 0 } : conv
      ));
    });
  }, [selectedConversationId]);

  useEffect(() => {
    const now = Date.now();
    const mutedMap: Record<string, string> = {};
    for (const conv of conversations) {
      if (!conv.muted_until) continue;
      if (conv.muted_until === 'forever') {
        mutedMap[String(conv.id)] = 'forever';
        continue;
      }

      const ts = new Date(conv.muted_until).getTime();
      if (!Number.isNaN(ts) && ts > now) {
        mutedMap[String(conv.id)] = conv.muted_until;
      }
    }

    localStorage.setItem('conversation_mutes', JSON.stringify(mutedMap));
  }, [conversations]);

  const createOrOpenDirectConversation = useCallback(async (friend: Friend) => {
    const existing = conversations.find(conv => conv.type === 'direct' && conv.participants.includes(friend.id));
    if (existing) return existing;

    const created = await createDirectConversation(friend.id);
    setConversations(prev => sortConversationList(
      [created, ...prev.filter(conv => conv.id !== created.id)],
      sortMode,
    ));
    return created;
  }, [conversations, sortMode]);

  const createGroupDialog = useCallback(async (payload: { name: string; description?: string; participantIds: number[] }) => {
    const created = await createGroupConversation(payload.name, payload.participantIds, payload.description);
    setConversations(prev => sortConversationList(
      [created, ...prev.filter(conv => conv.id !== created.id)],
      sortMode,
    ));
    return created;
  }, [sortMode]);

  const applyConversationUpdate = useCallback((updatedConversation: Conversation) => {
    setConversations(prev => sortConversationList(
      prev.map(conv => (conv.id === updatedConversation.id ? mergeConversationSnapshot(conv, updatedConversation) : conv)),
      sortMode,
    ));
  }, [mergeConversationSnapshot, sortMode]);

  const removeConversation = useCallback((conversationId: number) => {
    setConversations(prev => prev.filter(conv => conv.id !== conversationId));
  }, []);

  const updatePrefs = useCallback(async (
    conversationId: number,
    payload: { is_pinned?: boolean; is_archived?: boolean; mute_for?: 'off' | '1h' | '8h' | '24h' | 'forever' },
  ) => {
    try {
      const prefs = await updateConversationPreferences(conversationId, payload);
      setConversations(prev => sortConversationList(
        prev.map(conv => (
          conv.id === conversationId
            ? {
                ...conv,
                is_pinned: prefs.is_pinned,
                is_archived: prefs.is_archived,
                is_muted: prefs.is_muted,
                muted_until: prefs.muted_until,
              }
            : conv
        )),
        sortMode,
      ));

      return prefs;
    } catch (error) {
      console.error('Failed to update conversation preferences:', error);
      return null;
    }
  }, [sortMode]);

  const togglePin = useCallback((conversationId: number, current: boolean | undefined) => {
    return updatePrefs(conversationId, { is_pinned: !current });
  }, [updatePrefs]);

  const toggleArchive = useCallback((conversationId: number, current: boolean | undefined) => {
    return updatePrefs(conversationId, { is_archived: !current });
  }, [updatePrefs]);

  const toggleMute = useCallback((conversationId: number, current: boolean | undefined) => {
    return updatePrefs(conversationId, { mute_for: current ? 'off' : 'forever' });
  }, [updatePrefs]);

  const applyOptimisticMessageMeta = useCallback((
    conversationId: number,
    text: string,
    attachment?: string,
    type?: string,
    messageId?: number,
    createdAt?: string,
    currentUserUsername: string = 'Вы',
  ) => {
    setConversations(prev => {
      const nextCreatedAt = createdAt || new Date().toISOString();
      return sortConversationList(prev.map(conv => (
        conv.id === conversationId
          ? {
              ...conv,
              last_message: {
                id: messageId || 0,
                text,
                attachment,
                type,
                sender: { id: currentUserId, username: currentUserUsername },
                created_at: nextCreatedAt,
              },
              last_message_at: nextCreatedAt,
            }
          : conv
      )), sortMode);
    });
  }, [currentUserId, sortMode]);

  return {
    applyConversationUpdate,
    applyOptimisticMessageMeta,
    conversations,
    createGroupDialog,
    createOrOpenDirectConversation,
    loading,
    removeConversation,
    setConversations,
    toggleArchive,
    toggleMute,
    togglePin,
  };
}
