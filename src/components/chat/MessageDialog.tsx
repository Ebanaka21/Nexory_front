import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useFriends, type Friend } from '../../contexts/FriendsContext';
import {
  getConversations,
  type Conversation,
} from '../../api/conversations';
import GroupSettingsPanel from './GroupSettingsPanel';
import {
  fetchMessages,
  sendMessage,
  editMessage,
  deleteMessage,
  clearConversationMessages,
  markMessageAsRead,
  searchConversationMessages,
  forwardMessage,
  getPinnedMessages,
  pinMessage,
  unpinMessage,
  uploadFile,
  type Message,
  type PinnedMessage,
} from '../../api/messages';
import { useWebSocket } from '../../hooks/useWebSocket';
import { useNotifications } from '../../contexts/NotificationsContext';
import type { User } from '../../types/types';
import ImageLightbox from './ImageLightbox';
import FileSendModal from './FileSendModal';
import {
  DialogForwardModal,
  DialogSearchPanel,
  PinnedBar,
} from './MessageDialogSections';
import { DialogHeader } from './sections/DialogHeader';
import { DialogInfoPanel } from './sections/DialogInfoPanel';
import { DialogMessagesViewport } from './sections/DialogMessagesViewport';
import { DialogComposer } from './sections/DialogComposer';
import VoiceRecorder from './VoiceRecorder';
import CallDialog from '../calls/CallDialog';
import IncomingCallDialog from '../calls/IncomingCallDialog';
import { useDialogCall } from './hooks/useDialogCall';
import { useDialogInfo } from './hooks/useDialogInfo';

interface MessageDialogProps {
  friend: Friend | null;
  conversation: Conversation | null;
  onClose: () => void;
  currentUserId: number;
  onConversationUpdated?: (conversation: Conversation) => void;
  onMessageSent?: (
    conversationId: number,
    text: string,
    attachment?: string,
    type?: string,
    messageId?: number,
    createdAt?: string,
  ) => void;
  onToggleConversationPin?: (conversationId: number, current: boolean | undefined) => void;
  onToggleConversationArchive?: (conversationId: number, current: boolean | undefined) => void;
  onToggleConversationMute?: (conversationId: number, current: boolean | undefined) => void;
  onLeaveConversation?: (conversationId: number) => void;
}

export default function MessageDialog({
  friend,
  conversation,
  onClose,
  currentUserId,
  onConversationUpdated,
  onMessageSent,
  onToggleConversationPin,
  onToggleConversationArchive,
  onToggleConversationMute,
  onLeaveConversation,
}: MessageDialogProps) {
  const { friends } = useFriends();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const modalFileInputRef = useRef<HTMLInputElement>(null);
  const [pendingFiles, setPendingFiles] = useState<{ file: File; preview?: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ percent: number; current: number; total: number; fileName: string } | null>(null);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const attachMenuRef = useRef<HTMLDivElement>(null);
  const moodMenuRef = useRef<HTMLDivElement>(null);
  const [showMoodMenu, setShowMoodMenu] = useState(false);
  const [selectedMood, setSelectedMood] = useState<string | undefined>(undefined);
  const [isDragging, setIsDragging] = useState(false);
  const dragCounterRef = useRef(0);

  // Search in current chat
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Message[]>([]);
  const [searching, setSearching] = useState(false);
  const [pinnedMessages, setPinnedMessages] = useState<PinnedMessage[]>([]);
  const [pinLoadingIds, setPinLoadingIds] = useState<number[]>([]);
  const [pinnedBarIndex, setPinnedBarIndex] = useState(0);
  const [pinnedBarHidden, setPinnedBarHidden] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<number | null>(null);
  const [pendingJumpMessageId, setPendingJumpMessageId] = useState<number | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [newIncomingCount, setNewIncomingCount] = useState(0);
  const highlightedMessageTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoScrollEnabledRef = useRef(true);

  // Forward message modal state
  const [forwardingMessage, setForwardingMessage] = useState<Message | null>(null);
  const [forwardTargets, setForwardTargets] = useState<Conversation[]>([]);
  const [forwardLoading, setForwardLoading] = useState(false);
  const [forwardSearch, setForwardSearch] = useState('');

  // Reply state
  const [replyTo, setReplyTo] = useState<Message | null>(null);

  // Edit state (Telegram-style: puts text in input)
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Voice call state
  // Lightbox state
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);

  // Chat activity indicator state (typing / recording voice)
  const [chatActivity, setChatActivity] = useState<{ username: string; kind: 'typing' | 'recording' } | null>(null);
  const [peerLastActivityAt, setPeerLastActivityAt] = useState<number | null>(null);
  const activityTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef<number>(0);
  const stopTypingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingReadReceiptsRef = useRef<Map<number, string | undefined>>(new Map());

  // WebSocket
  const { subscribe, emit } = useWebSocket({ id: currentUserId, username: '' } as User);
  const {
    activeCall,
    incomingCall,
    isCallMinimized,
    setCallMinimized,
    handleAcceptIncoming,
    handleDeclineIncoming,
    handleEndActiveCall,
    handleStartCall,
  } = useDialogCall({
    conversation,
    friend,
    subscribe,
  });

  // Track when call became connected — persists across minimize/restore
  const [connectedSince, setConnectedSince] = useState<number | null>(null);
  useEffect(() => {
    if (activeCall?.status === 'connected' && !connectedSince) {
      setConnectedSince(Date.now());
    } else if (!activeCall) {
      setConnectedSince(null);
    }
  }, [activeCall?.status, activeCall, connectedSince]);
  const { setActiveConversationId } = useNotifications();
  const {
    currentUserRole,
    isGroupOwner,
    canManageParticipants,
    canManageParticipantRoles,
    showInfoPanel,
    infoPanelVisible,
    groupAvatarUploading,
    groupAvatarInputRef,
    showGroupSettingsPanel,
    groupSettingsPanelVisible,
    showInfoActionsMenu,
    infoActionsMenuClosing,
    showInvitePanel,
    invitePanelVisible,
    inviteSearch,
    setInviteSearch,
    inviteSelectedIds,
    inviteError,
    inviting,
    leaveGroupError,
    leavingGroup,
    infoTab,
    setInfoTab,
    infoActionsMenuRef,
    tabContainerRef,
    tabRefs,
    tabIndicator,
    participantProfiles,
    sharedGroups,
    directPeer,
    infoLoading,
    roleUpdatingUserId,
    memberActionError,
    localParticipantIds,
    localParticipantCount,
    displayName,
    presenceText,
    friendDisplayName,
    friendPresenceText,
    getPresenceLabel,
    filteredInviteCandidates,
    inviteCandidatesCount,
    toggleInviteSelection,
    handleInviteSubmit,
    getMemberRole,
    handleParticipantRoleUpdate,
    handleParticipantRemove,
    handleConversationInfoUpdate,
    handleGroupAvatarChange,
    infoCollections,
    infoTabs,
    openInfoPanel,
    closeInfoPanel,
    openGroupSettingsPanel,
    closeGroupSettingsPanel,
    closeInfoActionsMenu,
    openInvitePanel,
    closeInvitePanel,
    handleLeaveGroup,
    toggleInfoActionsMenu,
  } = useDialogInfo({
    conversation,
    friend,
    friends,
    currentUserId,
    messages,
    peerLastActivityAt,
    subscribe,
    onConversationUpdated,
    onLeaveConversation,
    onClose,
  });
  const loadPinnedForConversation = useCallback(async (convId: number) => {
    try {
      const pinned = await getPinnedMessages(convId);
      setPinnedMessages(pinned);
      setPinnedBarIndex(0);
      setPinnedBarHidden(false);
    } catch (error) {
      console.error('Error loading pinned messages:', error);
      setPinnedMessages([]);
    }
  }, []);
  const isNearBottom = useCallback((threshold: number = 120) => {
    const element = messagesContainerRef.current;
    if (!element) return true;
    return Math.abs(element.scrollTop) <= threshold;
  }, []);

  const scrollToConversationBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const element = messagesContainerRef.current;
    if (!element) return;
    element.scrollTo({ top: 0, behavior });
    autoScrollEnabledRef.current = true;
    setShowScrollToBottom(false);
    setNewIncomingCount(0);
  }, []);

  const restoreViewportAfterIncomingMessage = useCallback((previousScrollTop: number, previousScrollHeight: number) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const element = messagesContainerRef.current;
        if (!element) return;
        const heightDelta = element.scrollHeight - previousScrollHeight;
        element.scrollTop = previousScrollTop - heightDelta;
      });
    });
  }, []);

  const highlightMessage = useCallback((messageId: number) => {
    setHighlightedMessageId(messageId);
    if (highlightedMessageTimeoutRef.current) {
      clearTimeout(highlightedMessageTimeoutRef.current);
    }
    highlightedMessageTimeoutRef.current = setTimeout(() => {
      setHighlightedMessageId(null);
      highlightedMessageTimeoutRef.current = null;
    }, 2200);
  }, []);

  const scrollToRenderedMessageById = useCallback((messageId: number) => {
    const element = messagesContainerRef.current;
    if (!element) return;

    const target = element.querySelector(`[data-message-id="${messageId}"]`) as HTMLElement | null;
    if (!target) return false;

    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    autoScrollEnabledRef.current = false;
    setShowScrollToBottom(true);
    highlightMessage(messageId);
    return true;
  }, [highlightMessage]);

  const scrollToMessageById = useCallback((messageId: number) => {
    const foundInViewport = scrollToRenderedMessageById(messageId);
    if (foundInViewport) {
      setPendingJumpMessageId(null);
      return;
    }

    setPendingJumpMessageId(messageId);
    if (!loading && hasMore) {
      setPage(prev => prev + 1);
    }
  }, [hasMore, loading, scrollToRenderedMessageById]);

  const syncScrollToBottomState = useCallback(() => {
    const nextShowScrollButton = !isNearBottom(96);
    autoScrollEnabledRef.current = isNearBottom(18);
    setShowScrollToBottom(nextShowScrollButton);
    if (!nextShowScrollButton) {
      setNewIncomingCount(0);
    }
  }, [isNearBottom]);

  useEffect(() => {
    setActiveConversationId(conversation?.id ?? null);
    return () => setActiveConversationId(null);
  }, [conversation?.id, setActiveConversationId]);

  useEffect(() => {
    const element = messagesContainerRef.current;
    if (!element) return;

    const handleScroll = () => syncScrollToBottomState();
    handleScroll();
    element.addEventListener('scroll', handleScroll);

    return () => {
      element.removeEventListener('scroll', handleScroll);
    };
  }, [conversation?.id, syncScrollToBottomState]);

  useEffect(() => {
    return () => {
      if (highlightedMessageTimeoutRef.current) {
        clearTimeout(highlightedMessageTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setShowMenu(false);
      if (attachMenuRef.current && !attachMenuRef.current.contains(event.target as Node)) setShowAttachMenu(false);
      if (moodMenuRef.current && !moodMenuRef.current.contains(event.target as Node)) setShowMoodMenu(false);
      if (infoActionsMenuRef.current && !infoActionsMenuRef.current.contains(event.target as Node)) closeInfoActionsMenu();
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!conversation || !subscribe) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubscribe = subscribe('message:new', (data: any) => {
      if (data.conversation_id === conversation.id) {
        if (data.user_id === currentUserId) return;
        const shouldAutoScroll = autoScrollEnabledRef.current && isNearBottom(18) && !showSearch;
        const previousScrollTop = messagesContainerRef.current?.scrollTop ?? 0;
        const previousScrollHeight = messagesContainerRef.current?.scrollHeight ?? 0;
        setPeerLastActivityAt(Date.now());
        const newMessage: Message = {
          id: data.id as number,
          conversation_id: data.conversation_id as number,
          user_id: data.user_id as number,
          message: data.message as string,
          attachment: data.attachment as string | undefined,
          type: data.type as string,
          reply_to_id: data.reply_to_id as number | undefined,
          replyTo: data.reply_to || data.replyTo,
          mood: data.mood as string | undefined,
          forwarded_from: data.forwarded_from ?? data.forwardedFrom,
          voice_duration: data.voice_duration as number | undefined,
          voice_waveform: data.voice_waveform as number[] | undefined,
          created_at: data.created_at as string,
          user: data.user,
          link_preview: data.link_preview,
        };
        setMessages(prev => {
          if (prev.some(m => m.id === newMessage.id)) return prev;
          return [newMessage, ...prev];
        });
        if (shouldAutoScroll) {
          setTimeout(() => scrollToConversationBottom('smooth'), 50);
        } else {
          autoScrollEnabledRef.current = false;
          setShowScrollToBottom(true);
          setNewIncomingCount(prev => prev + 1);
          restoreViewportAfterIncomingMessage(previousScrollTop, previousScrollHeight);
        }
      }
    });
    return () => { unsubscribe?.(); };
  }, [
    conversation,
    currentUserId,
    isNearBottom,
    restoreViewportAfterIncomingMessage,
    scrollToConversationBottom,
    showSearch,
    subscribe,
  ]);

  // WebSocket: СЂРµР°Р»С‚Р°Р№Рј СѓРґР°Р»РµРЅРёРµ СЃРѕРѕР±С‰РµРЅРёР№ Рё РѕС‡РёСЃС‚РєР° РёСЃС‚РѕСЂРёРё
  useEffect(() => {
    if (!conversation || !subscribe) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubDeleted = subscribe('message:deleted', (data: any) => {
      if (data.conversation_id === conversation.id) {
        setMessages(prev => prev.filter(msg => msg.id !== data.message_id));
        setPinnedMessages(prev => prev.filter(pin => pin.message_id !== data.message_id));
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubCleared = subscribe('messages:cleared', (data: any) => {
      if (data.conversation_id === conversation.id) {
        setMessages([]);
        setPinnedMessages([]);
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubRead = subscribe('message:read', (data: any) => {
      const eventConversationId = Number(data.conversation_id ?? 0);
      if (eventConversationId !== conversation.id) return;

      const readerId = Number(data.reader_id ?? 0);
      if (readerId > 0 && readerId !== currentUserId) {
        setPeerLastActivityAt(Date.now());
      }

      const messageIds = (Array.isArray(data.message_ids) ? data.message_ids : [data.message_id ?? data.id])
        .map((value: unknown) => Number(value))
        .filter((value: number) => Number.isFinite(value) && value > 0);
      if (messageIds.length === 0) return;

      const readAtRaw = data.read_at;
      const readAt = typeof readAtRaw === 'string' ? readAtRaw : new Date().toISOString();
      const idsSet = new Set(messageIds);

      setMessages(prev => {
        let changed = false;
        const updated = prev.map((message) => {
          if (!idsSet.has(message.id)) return message;
          changed = true;
          return { ...message, is_read: true, read_at: readAt };
        });

        if (!changed) {
          messageIds.forEach((messageId: number) => pendingReadReceiptsRef.current.set(messageId, readAt));
          return prev;
        }

        messageIds.forEach((messageId: number) => pendingReadReceiptsRef.current.delete(messageId));
        return updated;
      });
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubReaction = subscribe('reaction:updated', (data: any) => {
      if (data.conversation_id === conversation.id) {
        setMessages(prev => prev.map(m =>
          m.id === data.message_id ? { ...m, reactions: data.reactions } : m
        ));
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubUpdated = subscribe('message:updated', (data: any) => {
      if (data.conversation_id === conversation.id) {
        setMessages(prev => prev.map(m =>
          m.id === data.message_id ? { ...m, message: data.message, is_edited: true, edited_at: data.edited_at } : m
        ));
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubPinned = subscribe('message:pinned', (data: any) => {
      if (Number(data.conversation_id) === conversation.id) {
        loadPinnedForConversation(conversation.id);
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubUnpinned = subscribe('message:unpinned', (data: any) => {
      if (Number(data.conversation_id) === conversation.id) {
        loadPinnedForConversation(conversation.id);
      }
    });

    return () => {
      unsubDeleted?.();
      unsubCleared?.();
      unsubRead?.();
      unsubReaction?.();
      unsubUpdated?.();
      unsubPinned?.();
      unsubUnpinned?.();
    };
  }, [conversation, subscribe, loadPinnedForConversation, currentUserId]);

  // Chat activity indicators: typing + recording voice
  useEffect(() => {
    if (!conversation || !subscribe) return;

    const isCurrentConversation = (data: unknown) => {
      if (!data || typeof data !== 'object') return false;
      const payload = data as { conversation_id?: number | string; target_user_id?: number | string };
      if (payload.conversation_id !== undefined && payload.conversation_id !== null) {
        return Number(payload.conversation_id) === conversation.id;
      }
      if (payload.target_user_id !== undefined && payload.target_user_id !== null) {
        return Number(payload.target_user_id) === currentUserId;
      }
      return false;
    };
    const scheduleActivityClear = () => {
      if (activityTimeoutRef.current) clearTimeout(activityTimeoutRef.current);
      activityTimeoutRef.current = setTimeout(() => setChatActivity(null), 4000);
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubTyping = subscribe('user_typing', (data: any) => {
      if (isCurrentConversation(data)) {
        setPeerLastActivityAt(Date.now());
        setChatActivity({ username: data.username, kind: 'typing' });
        scheduleActivityClear();
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubStopTyping = subscribe('user_stopped_typing', (data: any) => {
      if (isCurrentConversation(data)) {
        setChatActivity(prev => prev?.kind === 'typing' ? null : prev);
        if (activityTimeoutRef.current) clearTimeout(activityTimeoutRef.current);
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubVoiceRecording = subscribe('user_voice_recording', (data: any) => {
      if (isCurrentConversation(data)) {
        setPeerLastActivityAt(Date.now());
        setChatActivity({ username: data.username, kind: 'recording' });
        scheduleActivityClear();
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubVoiceRecordingStop = subscribe('user_stopped_voice_recording', (data: any) => {
      if (isCurrentConversation(data)) {
        setChatActivity(prev => prev?.kind === 'recording' ? null : prev);
        if (activityTimeoutRef.current) clearTimeout(activityTimeoutRef.current);
      }
    });

    return () => {
      unsubTyping?.();
      unsubStopTyping?.();
      unsubVoiceRecording?.();
      unsubVoiceRecordingStop?.();
      if (activityTimeoutRef.current) clearTimeout(activityTimeoutRef.current);
    };
  }, [conversation, subscribe, currentUserId]);

  const buildActivityPayloads = useCallback(() => {
    if (!conversation) return [] as Array<{ conversation_id: number; target_user_id?: number }>;

    const sourceParticipants = (conversation.type === 'group' && localParticipantIds.length > 0)
      ? localParticipantIds
      : (conversation.participants || []);

    const uniqueTargets = Array.from(
      new Set(
        sourceParticipants
          .map(id => Number(id))
          .filter(id => Number.isFinite(id) && id > 0 && id !== currentUserId)
      )
    );

    if (uniqueTargets.length > 0) {
      return uniqueTargets.map(targetUserId => ({
        conversation_id: conversation.id,
        target_user_id: targetUserId,
      }));
    }

    if (friend?.id && friend.id !== currentUserId) {
      return [{
        conversation_id: conversation.id,
        target_user_id: friend.id,
      }];
    }

    return [{ conversation_id: conversation.id }];
  }, [conversation, localParticipantIds, currentUserId, friend?.id]);

  const emitActivityEvent = useCallback((event: string) => {
    const payloads = buildActivityPayloads();
    for (const payload of payloads) {
      emit(event, payload);
    }
  }, [buildActivityPayloads, emit]);

  const emitStopTyping = useCallback(() => {
    emitActivityEvent('stop_typing');
  }, [emitActivityEvent]);

  const emitTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingEmitRef.current > 2000) {
      emitActivityEvent('typing');
      lastTypingEmitRef.current = now;
    }

    if (stopTypingTimeoutRef.current) clearTimeout(stopTypingTimeoutRef.current);
    stopTypingTimeoutRef.current = setTimeout(() => emitStopTyping(), 1800);
  }, [emitActivityEvent, emitStopTyping]);

  const emitVoiceRecordingStart = useCallback(() => {
    emitStopTyping();
    emitActivityEvent('voice_recording_start');
  }, [emitActivityEvent, emitStopTyping]);

  const emitVoiceRecordingStop = useCallback(() => {
    emitActivityEvent('voice_recording_stop');
  }, [emitActivityEvent]);

  useEffect(() => {
    return () => {
      if (stopTypingTimeoutRef.current) clearTimeout(stopTypingTimeoutRef.current);
      emitStopTyping();
      emitVoiceRecordingStop();
    };
  }, [conversation?.id, emitStopTyping, emitVoiceRecordingStop]);

  const conversationId = conversation?.id;
  const prevConvIdRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (prevConvIdRef.current !== conversationId) {
      prevConvIdRef.current = conversationId;
      setMessages([]);
      setPage(1);
      setHasMore(true);
      setReplyTo(null);
      setShowSearch(false);
      setSearchQuery('');
      setSearchResults([]);
      setSelectedMood(undefined);
      setShowMoodMenu(false);
      setForwardingMessage(null);
      setForwardTargets([]);
      setPinnedMessages([]);
      setPinLoadingIds([]);
      setPeerLastActivityAt(null);
      setShowScrollToBottom(false);
      setNewIncomingCount(0);
      setHighlightedMessageId(null);
      pendingReadReceiptsRef.current.clear();
    }
  }, [conversationId, loadPinnedForConversation]);

  useEffect(() => {
    if (!conversationId) return;
    loadPinnedForConversation(conversationId);
  }, [conversationId, loadPinnedForConversation]);

  useEffect(() => {
    if (!pendingJumpMessageId || showSearch) return;

    const targetExistsInState = messages.some((message) => message.id === pendingJumpMessageId);
    if (scrollToRenderedMessageById(pendingJumpMessageId)) {
      setPendingJumpMessageId(null);
      return;
    }

    if (!loading && hasMore && !targetExistsInState) {
      setPage(prev => prev + 1);
      return;
    }

    if (!loading && !hasMore) {
      setPendingJumpMessageId(null);
    }
  }, [
    hasMore,
    loading,
    messages,
    pendingJumpMessageId,
    scrollToRenderedMessageById,
    showSearch,
  ]);

  useEffect(() => {
    if (!conversationId) return;
    const loadMessages = async () => {
      try {
        setLoading(true);
        const response = await fetchMessages(conversationId, page);
        if (page === 1) {
          setMessages(response.data);
          const latestMessage = response.data[0];
          if (latestMessage && conversation && onConversationUpdated) {
            const currentLastMessageId = conversation.last_message?.id;
            if (currentLastMessageId !== latestMessage.id) {
              onConversationUpdated({
                ...conversation,
                last_message: {
                  id: latestMessage.id,
                  text: latestMessage.message,
                  attachment: latestMessage.attachment,
                  type: latestMessage.type,
                  sender: {
                    id: latestMessage.user_id,
                    username: latestMessage.user?.username || 'user',
                    display_name: latestMessage.user?.display_name,
                  },
                  created_at: latestMessage.created_at,
                },
                last_message_at: latestMessage.created_at,
              });
            }
          }
        } else {
          setMessages(prev => [...prev, ...response.data]);
        }
        setHasMore(response.meta.currentPage < response.meta.totalPages);
      } catch (error) {
        console.error('Error loading messages:', error);
      } finally {
        setLoading(false);
      }
    };
    loadMessages();
  }, [conversation?.id, conversation?.last_message?.id, conversationId, onConversationUpdated, page]);

  useEffect(() => {
    if (!conversationId || !showSearch) return;
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const results = await searchConversationMessages(conversationId, q, 100);
        if (!cancelled) setSearchResults(results);
      } catch (error) {
        console.error('Search error:', error);
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [conversationId, showSearch, searchQuery]);

  // Auto-mark unread messages as read when entering a chat
  const markedIdsRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    if (!messages.length || !conversation) return;
    const unread = messages.filter(m => m.user_id !== currentUserId && m.is_read === false && !markedIdsRef.current.has(m.id));
    for (const m of unread) {
      markedIdsRef.current.add(m.id);
      markMessageAsRead(m.id).catch(() => {});
    }
  }, [messages, conversation, currentUserId]);

  useEffect(() => {
    if (messages.length === 0 || pendingReadReceiptsRef.current.size === 0) return;

    setMessages(prev => {
      let changed = false;
      const consumedIds: number[] = [];

      const updated = prev.map((message) => {
        if (!pendingReadReceiptsRef.current.has(message.id)) return message;
        consumedIds.push(message.id);
        if (message.is_read) return message;
        changed = true;
        return {
          ...message,
          is_read: true,
          read_at: pendingReadReceiptsRef.current.get(message.id) || message.read_at,
        };
      });

      consumedIds.forEach((messageId) => pendingReadReceiptsRef.current.delete(messageId));
      return changed ? updated : prev;
    });
  }, [messages]);

  // File handling
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(e.target.files);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (photoInputRef.current) photoInputRef.current.value = '';
    if (modalFileInputRef.current) modalFileInputRef.current.value = '';
  };

  const cancelFile = (index?: number) => {
    if (index !== undefined) {
      setPendingFiles(prev => {
        const removed = prev[index];
        if (removed?.preview) URL.revokeObjectURL(removed.preview);
        return prev.filter((_, i) => i !== index);
      });
    } else {
      pendingFiles.forEach(f => { if (f.preview) URL.revokeObjectURL(f.preview); });
      setPendingFiles([]);
    }
  };

  const addFiles = (fileList: FileList | File[]) => {
    const arr = Array.from(fileList);
    if (arr.length === 0) return;
    const newFiles = arr.map(file => ({
      file,
      preview: file.type.startsWith('image/') || file.type.startsWith('video/')
        ? URL.createObjectURL(file) : undefined,
    }));
    setPendingFiles(prev => [...prev, ...newFiles]);
  };

  // Clipboard paste (Ctrl+V РґР»СЏ РёР·РѕР±СЂР°Р¶РµРЅРёР№)
  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) imageFiles.push(file);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      addFiles(imageFiles);
    }
  };

  // Drag & drop
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    dragCounterRef.current++;
    if (e.dataTransfer.types.includes('Files')) setIsDragging(true);
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    dragCounterRef.current--;
    if (dragCounterRef.current === 0) setIsDragging(false);
  };
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    setIsDragging(false);
    dragCounterRef.current = 0;
    if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
  };

  // Send from modal: upload all files, create one message with JSON array attachment
  const handleSendFromModal = async (caption: string, filesToSend: { file: File; preview?: string }[]) => {
    if (!conversation || filesToSend.length === 0) return;
    emitStopTyping();
    emitVoiceRecordingStop();

    const currentReplyTo = replyTo;
    const currentMood = selectedMood;
    setPendingFiles([]);
    setReplyTo(null);
    setUploading(true);
    setUploadProgress({
      percent: 0,
      current: 0,
      total: filesToSend.length,
      fileName: filesToSend[0]?.file.name || '',
    });

    try {
      // Upload all files, keeping metadata
      const uploadedFiles: { url: string; name: string; mime: string }[] = [];
      for (let i = 0; i < filesToSend.length; i++) {
        const f = filesToSend[i];
        const uploaded = await uploadFile(f.file, {
          onProgress: (percent) => {
            const total = filesToSend.length;
            const aggregate = Math.round(((i + percent / 100) / total) * 100);
            setUploadProgress({
              percent: aggregate,
              current: i + 1,
              total,
              fileName: f.file.name,
            });
          },
        });
        uploadedFiles.push({ url: uploaded.url, name: uploaded.originalName, mime: uploaded.mimeType });
      }

      // Always store as JSON with metadata so file types can be determined from /api/files/:id URLs
      const attachmentValue = JSON.stringify(uploadedFiles);

      const msgText = caption || (filesToSend.length === 1 ? filesToSend[0].file.name : `${filesToSend.length} файлов`);
      const msgType = 'file';

      // Optimistic
      const tempId = Date.now();
      const tempMessage: Message = {
        id: tempId,
        conversation_id: conversation.id,
        user_id: currentUserId,
        message: msgText,
        attachment: attachmentValue,
        type: msgType,
        mood: currentMood,
        reply_to_id: currentReplyTo?.id,
        replyTo: currentReplyTo || undefined,
        created_at: new Date().toISOString(),
        user: { id: currentUserId, username: 'Вы' },
      };
      setMessages(prev => [tempMessage, ...prev]);
      setTimeout(() => scrollToConversationBottom('smooth'), 50);

      try {
        const sentMessage = await sendMessage(conversation.id, msgText, currentReplyTo?.id, attachmentValue, { mood: currentMood });
        setMessages(prev => prev.map(msg => (msg.id === tempId ? sentMessage : msg)));
        onMessageSent?.(
          conversation.id,
          msgText,
          attachmentValue,
          msgType,
          sentMessage.id,
          sentMessage.created_at,
        );
        setSelectedMood(undefined);
      } catch {
        setMessages(prev => prev.filter(msg => msg.id !== tempId));
      }
    } catch (err) {
      console.error('File upload error:', err);
      alert('Ошибка загрузки файлов');
    } finally {
      setUploading(false);
      setUploadProgress(null);
      // Clean up previews
      filesToSend.forEach(f => { if (f.preview) URL.revokeObjectURL(f.preview); });
    }
  };

  // Send text only, or save an existing edit.
  const handleSendMessage = useCallback(async () => {
    if (!inputText.trim() || !conversation) return;
    emitStopTyping();

    const text = inputText.trim();

    if (editingMessage) {
      const msgId = editingMessage.id;
      setInputText('');
      setEditingMessage(null);
      try {
        const edited = await editMessage(msgId, text);
        setMessages(prev => prev.map(msg => (msg.id === msgId ? edited : msg)));
      } catch (e) {
        console.error(e);
      }
      return;
    }

    const currentReplyTo = replyTo;
    const currentMood = selectedMood;
    setInputText('');
    setReplyTo(null);

    const tempId = Date.now();
    const tempMessage: Message = {
      id: tempId,
      conversation_id: conversation.id,
      user_id: currentUserId,
      message: text,
      type: 'text',
      mood: currentMood,
      reply_to_id: currentReplyTo?.id,
      replyTo: currentReplyTo || undefined,
      created_at: new Date().toISOString(),
      user: { id: currentUserId, username: 'Вы' },
    };
    setMessages(prev => [tempMessage, ...prev]);
    setTimeout(() => scrollToConversationBottom('smooth'), 50);

    try {
      const sentMessage = await sendMessage(conversation.id, text, currentReplyTo?.id, undefined, { mood: currentMood });
      setMessages(prev => prev.map(msg => (msg.id === tempId ? sentMessage : msg)));
      onMessageSent?.(
        conversation.id,
        text,
        undefined,
        'text',
        sentMessage.id,
        sentMessage.created_at,
      );
      setSelectedMood(undefined);
    } catch {
      setMessages(prev => prev.filter(msg => msg.id !== tempId));
    }
  }, [
    conversation,
    currentUserId,
    editingMessage,
    emitStopTyping,
    inputText,
    onMessageSent,
    replyTo,
    selectedMood,
  ]);

  const handleStartEdit = (message: Message) => {
    setEditingMessage(message);
    setReplyTo(null);
    setInputText(message.message || '');
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  // kept for any direct call (not used from MessageItem anymore)
  const handleEditMessage = async (id: number, text: string) => {
    try {
      const editedMessage = await editMessage(id, text);
      setMessages(prev => prev.map(msg => (msg.id === id ? editedMessage : msg)));
    } catch (e) { console.error(e); }
  };
  void handleEditMessage;

  const handleDeleteMessage = async (id: number) => {
    if (!confirm('Удалить?')) return;
    try {
      await deleteMessage(id);
      setMessages(prev => prev.filter(msg => msg.id !== id));
      setPinnedMessages(prev => prev.filter(pin => pin.message_id !== id));
    } catch (e) { console.error(e); }
  };

  const handleTogglePin = async (msg: Message) => {
    if (pinLoadingIds.includes(msg.id)) return;
    const isPinned = pinnedMessages.some(p => p.message_id === msg.id);
    setPinLoadingIds(prev => [...prev, msg.id]);
    try {
      if (isPinned) {
        await unpinMessage(msg.id);
        setPinnedMessages(prev => prev.filter(p => p.message_id !== msg.id));
      } else {
        const pinned = await pinMessage(msg.id);
        setPinnedMessages(prev => [pinned, ...prev.filter(p => p.message_id !== pinned.message_id)]);
      }
    } catch (error) {
      console.error('Pin toggle error:', error);
    } finally {
      setPinLoadingIds(prev => prev.filter(id => id !== msg.id));
    }
  };

  const openForwardModal = async (msg: Message) => {
    setForwardingMessage(msg);
    setForwardLoading(true);
    try {
      const list = await getConversations();
      setForwardTargets(list.filter(c => c.id !== conversation?.id));
    } catch (e) {
      console.error(e);
      setForwardTargets([]);
    } finally {
      setForwardLoading(false);
    }
  };

  const handleForwardToConversation = async (targetConversationId: number) => {
    if (!forwardingMessage) return;
    try {
      await forwardMessage(forwardingMessage.id, targetConversationId);
      setForwardingMessage(null);
      setForwardTargets([]);
    } catch (error) {
      console.error('Forward error:', error);
      alert('Ошибка пересылки сообщения');
    }
  };

  const handleClearHistory = async () => {
    if (!conversation || !confirm('Очистить всю историю сообщений?')) return;
    try {
      await clearConversationMessages(conversation.id);
      setMessages([]);
      setPinnedMessages([]);
      setShowMenu(false);
    } catch (e) {
      console.error(e);
      alert('Ошибка очистки истории');
    }
  };

  const handleImageClick = (src: string, allImages: string[]) => {
    setLightboxSrc(src);
    setLightboxImages(allImages);
  };

  const handleMessagesViewportLoadMore = useCallback(() => {
    setPage(prev => prev + 1);
  }, []);

  const handleMessageReactionsUpdate = useCallback((messageId: number, reactions: Message['reactions']) => {
    setMessages(prev => prev.map(message => (
      message.id === messageId ? { ...message, reactions } : message
    )));
  }, []);

  const handleComposerInputChange = useCallback((nextValue: string) => {
    setInputText(nextValue);
    if (nextValue.trim()) emitTyping();
    else emitStopTyping();
  }, [emitStopTyping, emitTyping]);

  const handleComposerInputKeyDown = useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && editingMessage) {
      setEditingMessage(null);
      setInputText('');
      return;
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void handleSendMessage();
    }
  }, [editingMessage, handleSendMessage]);

  const handleVoiceRecorderSent = useCallback((msg?: {
    id: number;
    conversation_id: number;
    user_id?: number;
    message?: string;
    attachment?: unknown;
    type?: string;
    voice_duration?: number;
    voice_waveform?: number[];
    created_at?: string;
  }) => {
    if (!msg) return;

    const normalizedAttachment =
      typeof msg.attachment === 'string'
        ? msg.attachment
        : (msg.attachment ? JSON.stringify(msg.attachment) : undefined);
    const normalizedType = msg.type ?? 'voice';
    const normalizedText = msg.message ?? '';
    const voiceMessage: Message = {
      id: msg.id,
      conversation_id: msg.conversation_id,
      user_id: msg.user_id ?? currentUserId,
      message: normalizedText,
      attachment: normalizedAttachment,
      type: normalizedType,
      voice_duration: msg.voice_duration,
      voice_waveform: msg.voice_waveform,
      created_at: msg.created_at ?? new Date().toISOString(),
      user: { id: currentUserId, username: 'Вы' },
    };

    setMessages(prev => {
      if (prev.some(message => message.id === voiceMessage.id)) return prev;
      return [voiceMessage, ...prev];
    });
    setTimeout(() => scrollToConversationBottom('smooth'), 50);
    onMessageSent?.(
      conversation?.id ?? voiceMessage.conversation_id,
      normalizedText,
      normalizedAttachment,
      normalizedType,
      voiceMessage.id,
      voiceMessage.created_at,
    );
  }, [conversation?.id, currentUserId, onMessageSent, scrollToConversationBottom]);

  const displayedMessages = showSearch && searchQuery.trim() ? searchResults : messages;
  const pinnedIds = new Set(pinnedMessages.map(p => p.message_id));
  const searchStatusText = searching
    ? '\u041F\u043E\u0438\u0441\u043A...'
    : searchQuery.trim()
      ? `\u041D\u0430\u0439\u0434\u0435\u043D\u043E: ${searchResults.length}`
      : '\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0442\u0435\u043A\u0441\u0442 \u0434\u043B\u044F \u043F\u043E\u0438\u0441\u043A\u0430';
  const pinnedBarTitle = pinnedMessages.length > 1
    ? `\u0417\u0430\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u043D\u043E\u0435 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 ${pinnedBarIndex + 1} \u0438\u0437 ${pinnedMessages.length}`
    : '\u0417\u0430\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u043D\u043E\u0435 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435';
  const forwardModalLabels = {
    title: '\u041F\u0435\u0440\u0435\u0441\u043B\u0430\u0442\u044C \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435',
    filePreview: '\u0424\u0430\u0439\u043B',
    searchPlaceholder: '\u041F\u043E\u0438\u0441\u043A \u0434\u0438\u0430\u043B\u043E\u0433\u0430...',
    loadingText: '\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430...',
    emptyText: '\u041D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E',
    defaultUserName: 'User',
    fallbackConversationPrefix: '\u0414\u0438\u0430\u043B\u043E\u0433 #',
    groupTypeLabel: '\u0413\u0440\u0443\u043F\u043F\u0430',
    directTypeLabel: '\u041B\u0438\u0447\u043D\u044B\u0435 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F',
  };
  const getPinnedPreviewText = (pinned: PinnedMessage): string => {
    const content = pinned.message?.message?.trim();
    if (content) return content;
    if (pinned.message?.attachment) return 'Файл или медиа';
    return `Сообщение #${pinned.message_id}`;
  };
  const moodOptions: { key: string; label: string; icon: string }[] = [
    { key: 'fun', label: 'Веселое', icon: '😄' },
    { key: 'serious', label: 'Серьезное', icon: '🧠' },
    { key: 'calm', label: 'Спокойное', icon: '🌿' },
    { key: 'angry', label: 'Резкое', icon: '⚡' },
    { key: 'sad', label: 'Грустное', icon: '🌧️' },
  ];
  const isConversationPinned = conversation?.is_pinned;
  const isConversationArchived = conversation?.is_archived;
  const isConversationMuted = conversation?.is_muted;

  return (
    <div
      className="flex flex-col h-full min-h-0 overflow-hidden bg-transparent relative"
      style={{ background: "var(--nx-chat-background, var(--nx-canvas))" }}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Drag overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-50 bg-[#0a0a0f]/80 backdrop-blur-xl rounded-[32px] flex items-center justify-center pointer-events-none animate-in fade-in duration-200">
          <div className="absolute inset-4 border-2 border-dashed border-[#5865f2]/50 rounded-[28px]" />
          <div className="relative flex flex-col items-center gap-4">
            <div className="w-20 h-20 rounded-[24px] bg-[#5865f2]/15 border border-[#5865f2]/30 flex items-center justify-center shadow-lg shadow-[#5865f2]/10 animate-bounce" style={{ animationDuration: '2s' }}>
              <i className="bx bx-cloud-upload text-4xl text-[#5865f2]"></i>
            </div>
            <div className="text-center">
              <p className="text-white font-bold text-xl mb-1">Загрузить в {displayName}</p>
              <p className="text-[#949ba4] text-sm">Перетащите фото, видео, документы</p>
            </div>
          </div>
        </div>
      )}

      {/* Image lightbox */}
      {lightboxSrc && (
        <ImageLightbox
          src={lightboxSrc}
          allImages={lightboxImages}
          onClose={() => { setLightboxSrc(null); setLightboxImages([]); }}
        />
      )}

      {/* File send modal (like Telegram) */}
      {pendingFiles.length > 0 && (
        <FileSendModal
          files={pendingFiles}
          onSend={handleSendFromModal}
          onClose={() => cancelFile()}
          onAddMore={() => modalFileInputRef.current?.click()}
          onRemove={(i) => cancelFile(i)}
          uploading={uploading}
          uploadProgress={uploadProgress}
          recipientName={displayName}
        />
      )}

      <DialogForwardModal
        forwardingMessage={forwardingMessage}
        forwardTargets={forwardTargets}
        forwardLoading={forwardLoading}
        forwardSearch={forwardSearch}
        labels={forwardModalLabels}
        onClose={() => { setForwardingMessage(null); setForwardSearch(''); }}
        onSearchChange={setForwardSearch}
        onForwardToConversation={(targetId) => {
          void handleForwardToConversation(targetId);
          setForwardSearch('');
        }}
      />

      {/* Hidden file inputs */}
      <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileSelect} />
      <input ref={photoInputRef} type="file" multiple accept="image/*,video/*" className="hidden" onChange={handleFileSelect} />
      <input ref={modalFileInputRef} type="file" multiple className="hidden" onChange={handleFileSelect} />

      <DialogHeader
        avatarUrl={conversation?.type === 'group' ? conversation.avatar : (friend?.avatar || directPeer?.avatar)}
        displayName={displayName}
        presenceText={presenceText}
        isMuted={isConversationMuted}
        isPinned={isConversationPinned}
        isArchived={isConversationArchived}
        isPeerOnline={directPeer?.status === 'online'}
        showCallButton={Boolean(friend)}
        callDisabled={Boolean(activeCall || incomingCall)}
        showMenu={showMenu}
        menuRef={menuRef}
        onClose={onClose}
        onOpenInfo={openInfoPanel}
        onStartCall={handleStartCall}
        onToggleMenu={() => setShowMenu((prev) => !prev)}
        onOpenSearch={() => {
          setShowSearch(true);
          setShowMenu(false);
        }}
        onTogglePin={() => {
          if (conversation && onToggleConversationPin) {
            onToggleConversationPin(conversation.id, isConversationPinned);
          }
          setShowMenu(false);
        }}
        onToggleArchive={() => {
          if (conversation && onToggleConversationArchive) {
            onToggleConversationArchive(conversation.id, isConversationArchived);
          }
          setShowMenu(false);
        }}
        onToggleMute={() => {
          if (conversation && onToggleConversationMute) {
            onToggleConversationMute(conversation.id, isConversationMuted);
          }
          setShowMenu(false);
        }}
        onClearHistory={handleClearHistory}
      />

      {showSearch && (
        <DialogSearchPanel
          value={searchQuery}
          statusText={searchStatusText}
          placeholder={'\u041F\u043E\u0438\u0441\u043A \u043F\u043E \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F\u043C...'}
          onChange={setSearchQuery}
          onClose={() => { setShowSearch(false); setSearchQuery(''); setSearchResults([]); }}
        />
      )}


      {pinnedMessages.length > 0 && !pinnedBarHidden && (
        <PinnedBar
          count={pinnedMessages.length}
          activeIndex={pinnedBarIndex}
          titleText={pinnedBarTitle}
          previewText={getPinnedPreviewText(pinnedMessages[pinnedBarIndex] ?? pinnedMessages[0])}
          onCycle={() => {
            const currentPinned = pinnedMessages[pinnedBarIndex] ?? pinnedMessages[0];
            if (currentPinned) {
              scrollToMessageById(currentPinned.message_id);
            }
            if (pinnedMessages.length > 1) {
              setPinnedBarIndex(index => (index + 1) % pinnedMessages.length);
            }
          }}
          onDismiss={() => setPinnedBarHidden(true)}
        />
      )}

      <DialogMessagesViewport
        conversationKey={conversationId ?? null}
        containerRef={messagesContainerRef}
        showSearch={showSearch}
        searchQuery={searchQuery}
        hasMore={hasMore}
        loading={loading}
        page={page}
        displayedMessages={displayedMessages}
        currentUserId={currentUserId}
        pinnedIds={pinnedIds}
        pinLoadingIds={pinLoadingIds}
        displayName={displayName}
        highlightedMessageId={highlightedMessageId}
        onLoadMore={handleMessagesViewportLoadMore}
        onEdit={handleStartEdit}
        onDelete={handleDeleteMessage}
        onReply={setReplyTo}
        onForward={openForwardModal}
        onTogglePin={handleTogglePin}
        onReactionsUpdate={handleMessageReactionsUpdate}
        onImageClick={handleImageClick}
      />

      {showScrollToBottom && (
        <button
          type="button"
          onClick={() => scrollToConversationBottom('smooth')}
          className="absolute right-6 md:right-7 bottom-[110px] md:bottom-[118px] z-20 w-[58px] h-[58px] rounded-[20px] border border-[#4f4278]/45 bg-[#17161f]/96 text-[#8f7cff] shadow-[0_18px_40px_rgba(7,7,10,0.42)] backdrop-blur-xl hover:bg-[#1b1924] transition-colors flex items-center justify-center"
          title="К новым сообщениям"
        >
          <i className="bx bx-down-arrow-alt text-[26px]" />
          {newIncomingCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[22px] h-[22px] inline-flex items-center justify-center rounded-full border border-[#17161f] bg-[#7453D1] px-1.5 text-[10px] font-bold text-white shadow-lg shadow-[#7453D1]/30">
              {newIncomingCount > 99 ? '99+' : newIncomingCount}
            </span>
          )}
        </button>
      )}

      <DialogComposer
        attachMenuRef={attachMenuRef}
        moodMenuRef={moodMenuRef}
        inputRef={inputRef}
        chatActivity={chatActivity}
        editingMessage={editingMessage}
        replyTo={replyTo}
        selectedMood={selectedMood}
        moodOptions={moodOptions}
        showAttachMenu={showAttachMenu}
        showMoodMenu={showMoodMenu}
        uploading={uploading}
        inputText={inputText}
        onToggleAttachMenu={() => setShowAttachMenu((prev) => !prev)}
        onOpenPhotos={() => {
          photoInputRef.current?.click();
          setShowAttachMenu(false);
        }}
        onOpenFiles={() => {
          fileInputRef.current?.click();
          setShowAttachMenu(false);
        }}
        onInputChange={handleComposerInputChange}
        onInputKeyDown={handleComposerInputKeyDown}
        onPaste={handlePaste}
        onToggleMoodMenu={() => setShowMoodMenu((prev) => !prev)}
        onSelectMood={(moodKey) => {
          setSelectedMood(moodKey);
          setShowMoodMenu(false);
        }}
        onClearMood={() => {
          setSelectedMood(undefined);
          setShowMoodMenu(false);
        }}
        onCancelEdit={() => {
          setEditingMessage(null);
          setInputText('');
        }}
        onCancelReply={() => setReplyTo(null)}
        onSendMessage={handleSendMessage}
        actionSlot={(
          <VoiceRecorder
            conversationId={conversation?.id ?? 0}
            onRecordingStart={emitVoiceRecordingStart}
            onRecordingStop={emitVoiceRecordingStop}
            onSent={handleVoiceRecorderSent}
          />
        )}
      />

      <DialogInfoPanel
        show={showInfoPanel}
        visible={infoPanelVisible}
        conversation={conversation}
        displayName={displayName}
        presenceText={presenceText}
        directPeer={directPeer}
        localParticipantCount={localParticipantCount}
        isConversationMuted={isConversationMuted}
        isConversationPinned={isConversationPinned}
        isConversationArchived={isConversationArchived}
        canManageParticipants={canManageParticipants}
        canManageParticipantRoles={canManageParticipantRoles}
        isGroupOwner={isGroupOwner}
        groupAvatarUploading={groupAvatarUploading}
        groupAvatarInputRef={groupAvatarInputRef}
        infoActionsMenuRef={infoActionsMenuRef}
        showInfoActionsMenu={showInfoActionsMenu}
        infoActionsMenuClosing={infoActionsMenuClosing}
        onClose={closeInfoPanel}
        onOpenGroupSettings={() => {
          closeInfoPanel();
          openGroupSettingsPanel();
        }}
        onToggleInfoActionsMenu={toggleInfoActionsMenu}
        onCloseInfoActionsMenu={closeInfoActionsMenu}
        onToggleMute={() => {
          if (conversation && onToggleConversationMute) {
            onToggleConversationMute(conversation.id, isConversationMuted);
          }
        }}
        onTogglePin={() => {
          if (conversation && onToggleConversationPin) {
            onToggleConversationPin(conversation.id, isConversationPinned);
          }
        }}
        onToggleArchive={() => {
          if (conversation && onToggleConversationArchive) {
            onToggleConversationArchive(conversation.id, isConversationArchived);
          }
        }}
        onGroupAvatarChange={handleGroupAvatarChange}
        onSetInfoTab={setInfoTab}
        onLeaveGroup={handleLeaveGroup}
        leavingGroup={leavingGroup}
        leaveGroupError={leaveGroupError}
        sharedGroups={sharedGroups}
        tabContainerRef={tabContainerRef}
        tabRefs={tabRefs}
        tabIndicator={tabIndicator}
        infoTabs={infoTabs}
        infoTab={infoTab}
        infoLoading={infoLoading}
        infoCollections={infoCollections}
        onOpenMedia={(url, images) => {
          setLightboxSrc(url);
          setLightboxImages(images);
        }}
        participantProfiles={participantProfiles}
        getPresenceLabel={getPresenceLabel}
        getMemberRole={getMemberRole}
        currentUserId={currentUserId}
        roleUpdatingUserId={roleUpdatingUserId}
        memberActionError={memberActionError}
        onParticipantRoleUpdate={handleParticipantRoleUpdate}
        onParticipantRemove={handleParticipantRemove}
        showInvitePanel={showInvitePanel}
        invitePanelVisible={invitePanelVisible}
        onOpenInvitePanel={openInvitePanel}
        onCloseInvitePanel={closeInvitePanel}
        inviteSearch={inviteSearch}
        onInviteSearchChange={setInviteSearch}
        filteredInviteCandidates={filteredInviteCandidates}
        inviteCandidatesCount={inviteCandidatesCount}
        inviteSelectedIds={inviteSelectedIds}
        onToggleInviteSelection={toggleInviteSelection}
        inviting={inviting}
        inviteError={inviteError}
        onInviteSubmit={handleInviteSubmit}
        friendDisplayName={friendDisplayName}
        friendPresenceText={friendPresenceText}
      />

      {/* Group Settings Panel */}
      {conversation?.type === 'group' && (
        <GroupSettingsPanel
          conversation={conversation}
          currentUserId={currentUserId}
          currentUserRole={currentUserRole}
          participantProfiles={participantProfiles}
          show={showGroupSettingsPanel}
          visible={groupSettingsPanelVisible}
          onClose={closeGroupSettingsPanel}
          onParticipantRoleUpdate={handleParticipantRoleUpdate}
          onParticipantRemove={handleParticipantRemove}
          onConversationUpdate={handleConversationInfoUpdate}
        />
      )}

      {/* Call dialogs — hidden when user minimized to floating bar */}
      {activeCall && friend && !isCallMinimized && (
        <CallDialog
          friend={{ id: friend.id, username: friend.username, avatar: friend.avatar }}
          localStream={activeCall.stream}
          remoteStream={activeCall.remoteStream}
          status={activeCall.status}
          connectedSince={connectedSince}
          onEnd={handleEndActiveCall}
          onMinimize={() => setCallMinimized(true)}
        />
      )}
      {incomingCall && (
        <IncomingCallDialog
          caller={incomingCall.caller}
          onAccept={handleAcceptIncoming}
          onDecline={handleDeclineIncoming}
        />
      )}
    </div>
  );
}

