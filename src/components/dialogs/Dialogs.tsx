import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { avatarGradient } from "../../utils/avatarColor";
import { useFriends } from "../../contexts/FriendsContext";
import MessageDialog from "../chat/MessageDialog";
import CreateDialogModal from "./CreateDialogModal";
import FavoritesBar from "./FavoritesBar";
import { type Friend } from "../../contexts/FriendsContext";
import api from "../../api/axios";
import { checkAuth } from "../../utils/auth";
import { type Conversation } from "../../api/conversations";
import { useWebSocket } from "../../hooks/useWebSocket";
import type { User } from "../../types/types";
import { getMessagePreviewMeta } from "./dialogs.helpers";
import type { Dialog, SortMode, UserDirectoryEntry } from "./dialogs.types";
import { useDialogsList } from "./hooks/useDialogsList";
import { useUserDirectory } from "./hooks/useUserDirectory";

export default function Dialogs({ sidebarOpen: _sidebarOpen, currentUser }: { sidebarOpen: boolean; currentUser?: User | null }) {
  void _sidebarOpen;
  const { friends } = useFriends();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [currentUserId, setCurrentUserId] = useState<number>(0);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [wsUser, setWsUser] = useState<User | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('date');
  const [showArchived, setShowArchived] = useState(false);
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [createInitialMode, setCreateInitialMode] = useState<'direct' | 'group'>('direct');
  const [contextMenu, setContextMenu] = useState<{ dialog: Dialog; x: number; y: number } | null>(null);
  const [emptyTapCount, setEmptyTapCount] = useState(0);
  const [emptyIconAligned, setEmptyIconAligned] = useState(false);
  const [emptyWavePulseId, setEmptyWavePulseId] = useState(0);
  const [emptyWaveActive, setEmptyWaveActive] = useState(false);

  const { subscribe } = useWebSocket(wsUser);
  const {
    userDirectory,
    mergeLiveFriend,
    rememberMessageSender,
    resolveDirectPeer,
    upsertUsers,
  } = useUserDirectory({
    friends,
    subscribe,
  });
  const {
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
  } = useDialogsList({
    currentUserId,
    selectedConversationId: selectedConversation?.id ?? null,
    sortMode,
    subscribe,
    onRememberSender: rememberMessageSender,
  });
  const handledFriendParamRef = useRef(false);
  const createMenuRef = useRef<HTMLDivElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const emptyTapResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const emptyWaveResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleMouseDown = (event: MouseEvent) => {
      if (showCreateMenu && createMenuRef.current && !createMenuRef.current.contains(event.target as Node)) {
        setShowCreateMenu(false);
      }
      if (contextMenu && contextMenuRef.current && !contextMenuRef.current.contains(event.target as Node)) {
        setContextMenu(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowCreateMenu(false);
        setContextMenu(null);
      }
    };
    const handleViewportChange = () => setContextMenu(null);

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);

    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [showCreateMenu, contextMenu]);

  useEffect(() => {
    if (!currentUserId || conversations.length === 0) return;

    const missingIds = new Set<number>();
    for (const conv of conversations) {
      if (conv.type !== 'direct') continue;
      const otherParticipantId = conv.participants.find(id => id !== currentUserId);
      if (!otherParticipantId) continue;
      if (!userDirectory[otherParticipantId]) {
        missingIds.add(otherParticipantId);
      }
    }

    if (missingIds.size === 0) return;

    let cancelled = false;
    const loadUsers = async () => {
      const entries = await Promise.all(
        Array.from(missingIds).map(async (userId) => {
          try {
            const response = await api.get(`/users/${userId}`);
            // API returns { success: true, user: { ... } }; extract the actual user object
            const raw = response.data?.user ?? response.data ?? {};
            if (!raw.id || !raw.username) return null;
            return {
              id: Number(raw.id),
              username: String(raw.username),
              display_name: (raw.display_name as string | undefined) || String(raw.username),
              avatar: raw.avatar as string | undefined,
              status: (raw.status as "online" | "offline" | "away" | "busy" | undefined) || 'offline',
              last_seen_at: raw.last_seen_at as string | undefined,
            } as UserDirectoryEntry;
          } catch {
            return null;
          }
        })
      );

      if (cancelled) return;
      upsertUsers(entries.filter((entry): entry is UserDirectoryEntry => Boolean(entry)));
    };

    loadUsers();
    return () => {
      cancelled = true;
    };
  }, [conversations, currentUserId, upsertUsers, userDirectory]);

  useEffect(() => {
    return () => {
      if (emptyTapResetRef.current) clearTimeout(emptyTapResetRef.current);
      if (emptyWaveResetRef.current) clearTimeout(emptyWaveResetRef.current);
    };
  }, []);

  useEffect(() => {
    if (!selectedConversation) return;
    if (emptyTapResetRef.current) {
      clearTimeout(emptyTapResetRef.current);
      emptyTapResetRef.current = null;
    }
    if (emptyWaveResetRef.current) {
      clearTimeout(emptyWaveResetRef.current);
      emptyWaveResetRef.current = null;
    }
    setEmptyTapCount(0);
    setEmptyWaveActive(false);
    setEmptyIconAligned(false);
  }, [selectedConversation]);

  const sidebarItems = [
    { icon: "bx-group", label: "Р”СЂСѓР·СЊСЏ", path: "/" },
    { icon: "bx-message-rounded-dots", label: "РЎРѕРѕР±С‰РµРЅРёСЏ", path: "/dialogs" }
  ];

  useEffect(() => {
    let cancelled = false;

    if (currentUser?.id) {
      setCurrentUserId(currentUser.id);
      setWsUser(currentUser);
      return () => {
        cancelled = true;
      };
    }

    checkAuth().then((user) => {
      if (cancelled || !user?.id) return;
      setCurrentUserId(user.id);
      setWsUser(user);
    });

    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const handleCreateDialog = async (friend: Friend) => {
    try {
      const conversation = await createOrOpenDirectConversation(friend);
      setSelectedFriend(friend);
      setSelectedConversation(conversation);
      setShowCreateModal(false);
    } catch {
      alert('РћС€РёР±РєР° СЃРѕР·РґР°РЅРёСЏ РґРёР°Р»РѕРіР°');
    }
  };

  const handleCreateGroupDialog = async (payload: { name: string; description?: string; participantIds: number[] }) => {
    const conversation = await createGroupDialog(payload);
    setSelectedConversation(conversation);
    setSelectedFriend(null);
    setShowCreateModal(false);
  };

  const applySelectedConversationPrefs = useCallback((
    conversationId: number,
    prefs: { is_pinned: boolean; is_archived: boolean; is_muted: boolean; muted_until: string | 'forever' | null }
  ) => {
    setSelectedConversation(prev => (
      prev && prev.id === conversationId
        ? {
            ...prev,
            is_pinned: prefs.is_pinned,
            is_archived: prefs.is_archived,
            is_muted: prefs.is_muted,
            muted_until: prefs.muted_until,
          }
        : prev
    ));
  }, []);

  const handleTogglePin = useCallback(async (conversationId: number, current: boolean | undefined) => {
    const prefs = await togglePin(conversationId, current);
    if (prefs) applySelectedConversationPrefs(conversationId, prefs);
  }, [applySelectedConversationPrefs, togglePin]);

  const handleToggleArchive = useCallback(async (conversationId: number, current: boolean | undefined) => {
    const prefs = await toggleArchive(conversationId, current);
    if (prefs) applySelectedConversationPrefs(conversationId, prefs);
  }, [applySelectedConversationPrefs, toggleArchive]);

  const handleToggleMute = useCallback(async (conversationId: number, current: boolean | undefined) => {
    const prefs = await toggleMute(conversationId, current);
    if (prefs) applySelectedConversationPrefs(conversationId, prefs);
  }, [applySelectedConversationPrefs, toggleMute]);

  const openCreateModal = (mode: 'direct' | 'group') => {
    setCreateInitialMode(mode);
    setShowCreateMenu(false);
    setShowCreateModal(true);
  };

  const handleEmptyStateIconClick = () => {
    if (emptyWaveActive) return;

    if (emptyTapResetRef.current) {
      clearTimeout(emptyTapResetRef.current);
      emptyTapResetRef.current = null;
    }
    if (emptyWaveResetRef.current) {
      clearTimeout(emptyWaveResetRef.current);
      emptyWaveResetRef.current = null;
    }

    setEmptyTapCount(prev => {
      const next = prev + 1;
      if (next >= 5) {
        setEmptyIconAligned(false);
        setEmptyWavePulseId(id => id + 1);
        setEmptyWaveActive(true);
        emptyWaveResetRef.current = setTimeout(() => {
          setEmptyWaveActive(false);
          setEmptyIconAligned(true);
          emptyWaveResetRef.current = null;
        }, 12600);
        return 0;
      }

      emptyTapResetRef.current = setTimeout(() => {
        setEmptyTapCount(0);
        emptyTapResetRef.current = null;
      }, 1400);

      return next;
    });
  };

  const openDialogContextMenu = (event: React.MouseEvent, dialog: Dialog) => {
    event.preventDefault();
    setContextMenu({
      dialog,
      x: event.clientX,
      y: event.clientY,
    });
  };

  const visibleConversations = conversations.filter(conv => showArchived ? Boolean(conv.is_archived) : !conv.is_archived);

  const dialogs: Dialog[] = visibleConversations.map(conv => {
    const isDirect = conv.type === 'direct';
    const otherParticipantId = isDirect ? conv.participants.find(id => id !== currentUserId) : undefined;
    const friend = isDirect && otherParticipantId ? friends.find(f => f.id === otherParticipantId) : undefined;
    const directoryUser = isDirect && otherParticipantId ? userDirectory[otherParticipantId] : undefined;
    const directName = friend
      ? (friend.custom_name || friend.display_name || friend.username)
      : (directoryUser?.display_name || directoryUser?.username);
    const fallbackName = isDirect
      ? `РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ #${otherParticipantId || conv.id}`
      : `Р“СЂСѓРїРїР° #${conv.id}`;
    const preview = getMessagePreviewMeta(
      conv.last_message?.text || '',
      conv.last_message?.attachment,
      conv.last_message?.type,
    );
    
    return {
      id: conv.id,
      conversationId: conv.id,
      name: conv.name || directName || fallbackName,
      lastMessage: preview.text,
      lastMessagePreviewImage: preview.imageUrl,
      lastMessageTime: conv.last_message?.created_at 
        ? new Date(conv.last_message.created_at).toLocaleString('ru-RU', { hour: '2-digit', minute: '2-digit' })
        : "",
      unreadCount: conv.unread_count || 0,
      avatar: friend?.avatar || directoryUser?.avatar || conv.avatar,
      isOnline: (friend?.status || directoryUser?.status) === "online",
      isPinned: conv.is_pinned,
      isArchived: conv.is_archived,
      isMuted: conv.is_muted,
      type: conv.type,
      participantCount: conv.participant_count,
    };
  });

  // ????????? title ? ??????????? ?????????????
  const totalUnread = dialogs.reduce((sum, d) => sum + d.unreadCount, 0);
  useEffect(() => {
    document.title = totalUnread > 0 ? `(${totalUnread}) Nexory` : 'Nexory';
  }, [totalUnread]);

  const filteredDialogs = dialogs.filter(dialog => dialog.name.toLowerCase().includes(searchQuery.toLowerCase()));

  // ?????????? ???? ?? ?????????
  const liveFriend = useMemo(() => mergeLiveFriend(selectedFriend), [mergeLiveFriend, selectedFriend]);

  const handleDialogClick = (dialog: Dialog) => {
    setContextMenu(null);

    // ?????????? ??????? ????????????? ??? ???????? ????
    if (dialog.conversationId) {
      setConversations(prev => prev.map(c =>
        c.id === dialog.conversationId ? { ...c, unread_count: 0 } : c
      ));
    }

    if (dialog.type === 'direct' && dialog.conversationId) {
      const conversation = conversations.find(c => c.id === dialog.conversationId);
      if (conversation) {
        const otherParticipantId = conversation.participants.find(id => id !== currentUserId);
        const friend = otherParticipantId ? resolveDirectPeer(otherParticipantId) : null;
        setSelectedFriend(friend);
        setSelectedConversation(conversation);
        return;
      }
    }
    const conversation = conversations.find(c => c.id === dialog.conversationId);
    setSelectedConversation(conversation || null);
    setSelectedFriend(null);
  };

  // URL Params Check
  useEffect(() => {
    if (handledFriendParamRef.current) return;

    const url = new URL(window.location.href);
    const friendParam = url.searchParams.get('friend');
    if (!friendParam) {
      handledFriendParamRef.current = true;
      return;
    }

    if (friends.length === 0) return;
    handledFriendParamRef.current = true;

    const clearFriendParam = () => {
      url.searchParams.delete('friend');
      const search = url.searchParams.toString();
      window.history.replaceState({}, '', `${url.pathname}${search ? `?${search}` : ''}${url.hash}`);
    };

    const friend = friends.find(f => f.username === friendParam);
    if (friend) {
      const existingConv = conversations.find(c => c.type === 'direct' && c.participants.includes(friend.id));
      if (existingConv) {
        setSelectedFriend(friend);
        setSelectedConversation(existingConv);
        clearFriendParam();
        return;
      }

      createOrOpenDirectConversation(friend).then(conv => {
        setSelectedFriend(friend);
        setSelectedConversation(conv);
      }).finally(clearFriendParam);
      return;
    }

    clearFriendParam();
  }, [createOrOpenDirectConversation, friends, conversations]);

  const contextMenuPosition = useMemo(() => {
    if (!contextMenu) return null;
    if (typeof window === 'undefined') {
      return { left: contextMenu.x, top: contextMenu.y };
    }
    const menuWidth = 224;
    const menuHeight = 160;
    return {
      left: Math.max(12, Math.min(contextMenu.x, window.innerWidth - menuWidth - 12)),
      top: Math.max(12, Math.min(contextMenu.y, window.innerHeight - menuHeight - 12)),
    };
  }, [contextMenu]);

  return (
    <div className="relative flex h-full text-[#dbdee1] font-sans selection:bg-[#5865f2] selection:text-white overflow-hidden">

      {/* Sidebar moved to NxSidebar in App.tsx */}

      <div className="relative z-10 flex-1 flex gap-4 p-4 h-full overflow-hidden">

        {/* Favorites Bar */}
        <FavoritesBar
          friends={friends}
          onSelectFriend={async (friend) => {
            const existingConv = conversations.find(c =>
              c.type === 'direct' && c.participants.includes(friend.id)
            );
            if (existingConv) {
              setSelectedFriend(friend);
              setSelectedConversation(existingConv);
            } else {
              const conversation = await createOrOpenDirectConversation(friend);
              setSelectedFriend(friend);
              setSelectedConversation(conversation);
            }
          }}
          selectedFriendId={selectedFriend?.id}
        />

        {/* LIST COLUMN (Left) */}
        <div className={`
          relative flex flex-col h-full bg-[#111111]/60 backdrop-blur-2xl border border-white/5 rounded-[32px] overflow-hidden shadow-2xl transition-all duration-500 ease-[cubic-bezier(0.25,1,0.5,1)]
          ${selectedConversation ? 'hidden md:flex md:w-[360px]' : 'w-[360px] max-w-5xl mx-auto'}
        `}>
          
          {/* Header */}
          <div className="p-5 pb-0">
            <div className="flex justify-between items-center mb-4 px-1">
              <h1 className="text-2xl font-bold text-white tracking-tight">Сообщения</h1>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const event = new KeyboardEvent('keydown', {
                      key: 'k',
                      ctrlKey: true,
                      bubbles: true,
                    });
                    document.dispatchEvent(event);
                  }}
                  className="w-8 h-8 rounded-full bg-white/5 hover:bg-[#5865f2] hover:text-white flex items-center justify-center transition-colors"
                  title="Поиск (Ctrl+K)"
                >
                  <i className="bx bx-search text-xl"></i>
                </button>
              </div>
            </div>

            <div className="relative group mb-2">
              <i className="bx bx-search absolute left-4 top-1/2 -translate-y-1/2 text-[#8a8e94] text-lg group-focus-within:text-white transition-colors"></i>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск диалогов"
                className="w-full bg-[#000000]/20 hover:bg-[#000000]/30 focus:bg-[#000000]/40 text-white pl-11 pr-4 py-3.5 rounded-2xl outline-none border border-transparent focus:border-white/5 transition-all placeholder-[#555] text-[15px] font-medium"
              />
            </div>

            <div className="flex items-center gap-2 mb-2">
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="flex-1 bg-[#000000]/25 border border-white/10 rounded-xl px-3 py-2 text-xs text-[#c5cad1] outline-none"
              >
                <option value="date">Сортировка: дата</option>
                <option value="unread">Сортировка: непрочитанные</option>
                <option value="pinned">Сортировка: закрепленные</option>
              </select>
              <button
                onClick={() => setShowArchived((prev) => !prev)}
                className={`px-3 py-2 rounded-xl text-xs transition-colors ${showArchived ? 'bg-[#5865f2] text-white' : 'bg-white/5 text-[#b2b7bf] hover:bg-white/10'}`}
              >
                {showArchived ? 'Активные' : 'Архив'}
              </button>
            </div>
          </div>

          {/* Dialog List */}
          <div className="flex-1 overflow-y-auto px-3 py-2 custom-scrollbar space-y-1">
            {loading ? (
              <div className="py-10 text-center text-[#555]">Загрузка...</div>
            ) : filteredDialogs.length > 0 ? (
              filteredDialogs.map((dialog) => (
                <div
                  key={dialog.id}
                  onClick={() => handleDialogClick(dialog)}
                  onContextMenu={(event) => openDialogContextMenu(event, dialog)}
                  className={`
                    group relative p-3 rounded-[20px] flex items-center gap-4 cursor-pointer transition-all duration-200 border
                    ${selectedConversation?.id === dialog.id
                      ? 'bg-white/10 border-white/10 shadow-lg'
                      : 'bg-transparent border-transparent hover:bg-white/5 hover:border-white/5'}
                  `}
                >
                  <div className="relative shrink-0">
                    {dialog.avatar ? (
                      <img src={dialog.avatar} alt="" className="w-12 h-12 rounded-[18px] object-cover bg-[#1e1e1e]" />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-[18px] flex items-center justify-center text-lg font-bold text-white shadow-inner"
                        style={{ background: avatarGradient(dialog.name) }}
                      >
                        {dialog.name[0].toUpperCase()}
                      </div>
                    )}
                    {dialog.isOnline && <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-[#3ba55c] border-[3px] border-[#0e0e11] rounded-full"></div>}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-0.5">
                      <div className="min-w-0 flex items-center gap-2">
                        <span className={`font-semibold truncate text-[15px] ${selectedConversation?.id === dialog.id ? 'text-white' : 'text-[#e0e0e0]'}`}>
                          {dialog.name}
                        </span>
                        {dialog.isMuted && (
                          <i
                            className="bx bx-bell-off text-[13px] text-[#8b9097] shrink-0"
                            title="Уведомления отключены"
                          />
                        )}
                        {dialog.type === 'group' && (
                          <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/10 text-[10px] text-[#c5cad1]">
                            <i className="bx bx-group text-[11px]"></i>
                            {dialog.participantCount || 0}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#666]">{dialog.lastMessageTime}</span>
                    </div>
                    <div className="flex items-center gap-2 min-h-[20px]">
                      <div className={`min-w-0 flex-1 inline-flex items-center gap-2 text-[13px] transition-colors ${selectedConversation?.id === dialog.id ? 'text-white/70' : 'text-[#777] group-hover:text-[#999]'}`}>
                        <span className="truncate">{dialog.lastMessage}</span>
                        {dialog.lastMessagePreviewImage && (
                          <img
                            src={dialog.lastMessagePreviewImage}
                            alt=""
                            className="w-6 h-6 rounded-lg object-cover shrink-0 border border-white/10 bg-black/20"
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {dialog.unreadCount > 0 && (
                    <div className={`min-w-[20px] h-5 flex items-center justify-center text-white text-[10px] font-bold rounded-full px-1.5 shadow-lg ${dialog.isMuted ? 'bg-[#5e636b] shadow-[#5e636b]/20' : 'bg-[#5865f2] shadow-[#5865f2]/20'}`}>
                      {dialog.unreadCount}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-20 text-[#555]">
                <i className="bx bx-message-square-x text-4xl mb-2 opacity-50"></i>
                <p>Диалогов нет</p>
              </div>
            )}
          </div>

          <div className="absolute right-5 bottom-5 z-20" ref={createMenuRef}>
            {showCreateMenu && (
              <div className="absolute right-0 bottom-[56px] w-52 bg-[#161618]/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl py-2">
                <button
                  onClick={() => openCreateModal('direct')}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3"
                >
                  <i className="bx bx-user-plus text-base"></i> Личный чат
                </button>
                <button
                  onClick={() => openCreateModal('group')}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3"
                >
                  <i className="bx bx-group text-base"></i> Группа
                </button>
              </div>
            )}
            <button
              onClick={() => setShowCreateMenu((prev) => !prev)}
              className={`w-12 h-12 rounded-full shadow-xl flex items-center justify-center transition-colors ${
                showCreateMenu
                  ? 'bg-[#4752c4] text-white'
                  : 'bg-[#5865f2] hover:bg-[#4752c4] text-white'
              }`}
              title="Создать чат"
            >
              <i className="bx bx-plus text-2xl"></i>
            </button>
          </div>
        </div>

        {/* CHAT WINDOW (Right) */}
        <div className={`
          flex-1 min-h-0 bg-[#111111]/60 backdrop-blur-2xl border border-white/5 rounded-[32px] relative overflow-hidden shadow-2xl transition-all duration-500
          flex flex-col
          ${selectedConversation
            ? 'opacity-100 translate-x-0'
            : 'hidden md:flex md:opacity-100 opacity-0 translate-x-10 pointer-events-none md:pointer-events-auto'}
        `}>
          {!selectedConversation && emptyWaveActive && (
            <div key={emptyWavePulseId} className="pointer-events-none absolute inset-0 z-[5] overflow-hidden flex items-center justify-center">
              <div className="dialogs-empty-wave">
                <span className="dialogs-empty-wave__pulse dialogs-empty-wave__pulse--a"></span>
                <span className="dialogs-empty-wave__pulse dialogs-empty-wave__pulse--b"></span>
                <span className="dialogs-empty-wave__pulse dialogs-empty-wave__pulse--c"></span>
                <span className="dialogs-empty-wave__glow"></span>
              </div>
            </div>
          )}
          {selectedConversation ? (
            <MessageDialog
              friend={liveFriend}
              conversation={selectedConversation}
              onClose={() => { setSelectedConversation(null); setSelectedFriend(null); }}
              currentUserId={currentUserId}
              onConversationUpdated={(updatedConversation) => {
                applyConversationUpdate(updatedConversation);
                setSelectedConversation(prev => (
                  prev && prev.id === updatedConversation.id
                    ? { ...prev, ...updatedConversation }
                    : prev
                ));
              }}
              onToggleConversationPin={handleTogglePin}
              onToggleConversationArchive={handleToggleArchive}
              onToggleConversationMute={handleToggleMute}
              onLeaveConversation={(conversationId) => {
                removeConversation(conversationId);
                setSelectedConversation(null);
                setSelectedFriend(null);
              }}
              onMessageSent={(convId, text, attachment, type, messageId, createdAt) => {
                applyOptimisticMessageMeta(convId, text, attachment, type, messageId, createdAt);
              }}
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center relative isolate">
              <div className="absolute inset-0 pointer-events-none bg-transparent z-0"></div>
              <button
                type="button"
                onClick={handleEmptyStateIconClick}
                title={emptyTapCount > 0 ? `Еще ${Math.max(0, 5 - emptyTapCount)} нажатия` : 'Нажмите 5 раз'}
                className={`relative z-10 w-24 h-24 rounded-[32px] bg-white/5 hover:bg-white/[0.08] flex items-center justify-center mb-6 shadow-2xl border border-white/5 transition-all duration-500 ${emptyIconAligned ? 'rotate-0 scale-[1.02]' : 'rotate-6'}`}
              >
                <i className="bx bxs-chat text-4xl text-[#333]"></i>
              </button>
              <h3 className="relative z-10 text-xl font-bold text-white mb-2">Выберите собеседника</h3>
              <p className="relative z-10 text-[#8a8e94]">Отправьте сообщение другу или начните новый чат</p>
            </div>
          )}
        </div>
      </div>

      {contextMenu && contextMenuPosition && (
        <div className="fixed inset-0 z-50" onClick={() => setContextMenu(null)}>
          <div
            ref={contextMenuRef}
            className="absolute w-56 bg-[#161618]/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl py-2"
            style={{ left: contextMenuPosition.left, top: contextMenuPosition.top }}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              onClick={() => {
                if (contextMenu.dialog.conversationId) {
                  togglePin(contextMenu.dialog.conversationId, contextMenu.dialog.isPinned);
                }
                setContextMenu(null);
              }}
              className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3"
            >
              <i className="bx bx-pin"></i> {contextMenu.dialog.isPinned ? 'Открепить' : 'Закрепить'}
            </button>
            <button
              onClick={() => {
                if (contextMenu.dialog.conversationId) {
                  toggleArchive(contextMenu.dialog.conversationId, contextMenu.dialog.isArchived);
                }
                setContextMenu(null);
              }}
              className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3"
            >
              <i className="bx bx-archive-in"></i> {contextMenu.dialog.isArchived ? 'Вернуть из архива' : 'В архив'}
            </button>
            <button
              onClick={() => {
                if (contextMenu.dialog.conversationId) {
                  toggleMute(contextMenu.dialog.conversationId, contextMenu.dialog.isMuted);
                }
                setContextMenu(null);
              }}
              className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3"
            >
              <i className={`bx ${contextMenu.dialog.isMuted ? 'bx-bell' : 'bx-bell-off'}`}></i> {contextMenu.dialog.isMuted ? 'Включить звук' : 'Отключить звук'}
            </button>
          </div>
        </div>
      )}

      {showCreateModal && (
        <CreateDialogModal
          friends={friends}
          onClose={() => setShowCreateModal(false)}
          initialMode={createInitialMode}
          onCreateDirect={handleCreateDialog}
          onCreateGroup={handleCreateGroupDialog}
        />
      )}
    </div>
  );
}
