import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api from '../../../api/axios';
import {
  addParticipant,
  getConversations,
  removeParticipant,
  updateConversation,
  updateParticipantRole,
  type Conversation,
} from '../../../api/conversations';
import { uploadFile, type Message } from '../../../api/messages';
import type { Friend } from '../../../contexts/FriendsContext';
import {
  attachmentType,
  displayNameFromUser,
  extractParticipantRoles,
  normalizeElevatedRole,
  parseAttachments,
  resolveAttachmentUrl,
  URL_REGEX,
} from '../messageDialog.helpers';
import type { GroupElevatedRole, GroupRole, UserProfileLite } from '../messageDialog.types';

type InfoTabId = 'media' | 'files' | 'links' | 'voice' | 'shared' | 'members';

type PresenceSubscribeFn = (
  event: 'user:status_changed' | 'friend_status_changed' | 'user:online' | 'user:offline',
  callback: (payload: unknown) => void,
) => (() => void) | void;

interface UseDialogInfoParams {
  conversation: Conversation | null;
  friend: Friend | null;
  friends: Friend[];
  currentUserId: number;
  messages: Message[];
  peerLastActivityAt: number | null;
  subscribe: PresenceSubscribeFn;
  onConversationUpdated?: (conversation: Conversation) => void;
  onLeaveConversation?: (conversationId: number) => void;
  onClose: () => void;
}

export function useDialogInfo({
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
}: UseDialogInfoParams) {
  const [showInfoPanel, setShowInfoPanel] = useState(false);
  const [infoPanelVisible, setInfoPanelVisible] = useState(false);
  const [groupAvatarUploading, setGroupAvatarUploading] = useState(false);
  const groupAvatarInputRef = useRef<HTMLInputElement>(null);
  const [showGroupSettingsPanel, setShowGroupSettingsPanel] = useState(false);
  const [groupSettingsPanelVisible, setGroupSettingsPanelVisible] = useState(false);
  const [showInfoActionsMenu, setShowInfoActionsMenu] = useState(false);
  const [infoActionsMenuClosing, setInfoActionsMenuClosing] = useState(false);
  const [showInvitePanel, setShowInvitePanel] = useState(false);
  const [invitePanelVisible, setInvitePanelVisible] = useState(false);
  const [inviteSearch, setInviteSearch] = useState('');
  const [inviteSelectedIds, setInviteSelectedIds] = useState<number[]>([]);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [leaveGroupError, setLeaveGroupError] = useState<string | null>(null);
  const [leavingGroup, setLeavingGroup] = useState(false);
  const [infoTab, setInfoTab] = useState<InfoTabId>('media');
  const infoActionsMenuRef = useRef<HTMLDivElement>(null);
  const tabContainerRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [tabIndicator, setTabIndicator] = useState({ left: 0, width: 0 });
  const [participantProfiles, setParticipantProfiles] = useState<UserProfileLite[]>([]);
  const [sharedGroups, setSharedGroups] = useState<Conversation[]>([]);
  const [directPeerProfile, setDirectPeerProfile] = useState<UserProfileLite | null>(null);
  const [infoLoading, setInfoLoading] = useState(false);
  const [localParticipantIds, setLocalParticipantIds] = useState<number[]>([]);
  const [localParticipantCount, setLocalParticipantCount] = useState(0);
  const [localParticipantRoles, setLocalParticipantRoles] = useState<Record<number, GroupElevatedRole>>({});
  const [roleUpdatingUserId, setRoleUpdatingUserId] = useState<number | null>(null);
  const [memberActionError, setMemberActionError] = useState<string | null>(null);

  const showInfoActionsMenuRef = useRef(false);
  useEffect(() => {
    showInfoActionsMenuRef.current = showInfoActionsMenu;
  }, [showInfoActionsMenu]);

  const applyConversationParticipantState = useCallback((sourceConversation: Conversation | null) => {
    if (!sourceConversation || sourceConversation.type !== 'group') {
      setLocalParticipantIds([]);
      setLocalParticipantCount(0);
      setLocalParticipantRoles({});
      return;
    }

    const ids = Array.from(new Set((sourceConversation.participants || []).map((id) => Number(id)).filter(Boolean)));
    setLocalParticipantIds(ids);
    setLocalParticipantCount(sourceConversation.participant_count || ids.length);
    setLocalParticipantRoles(extractParticipantRoles(sourceConversation));
  }, []);

  useEffect(() => {
    applyConversationParticipantState(conversation);
  }, [
    conversation?.id,
    conversation?.participants,
    conversation?.participant_count,
    conversation?.participant_roles,
    conversation?.creator_id,
    conversation?.type,
    applyConversationParticipantState,
  ]);

  useEffect(() => {
    setShowInfoPanel(false);
    setInfoPanelVisible(false);
    setShowInfoActionsMenu(false);
    setInfoActionsMenuClosing(false);
    setShowInvitePanel(false);
    setInvitePanelVisible(false);
    setInviteSearch('');
    setInviteSelectedIds([]);
    setInviteError(null);
    setInviting(false);
    setLeaveGroupError(null);
    setLeavingGroup(false);
    setInfoTab('media');
    setParticipantProfiles([]);
    setSharedGroups([]);
    setDirectPeerProfile(null);
    setRoleUpdatingUserId(null);
    setMemberActionError(null);
  }, [conversation?.id]);

  const currentUserRole = useMemo<GroupRole>(() => {
    if (!conversation || conversation.type !== 'group') return 'member';

    const roleFromResponse = normalizeElevatedRole(conversation.current_user_role);
    if (roleFromResponse) return roleFromResponse;
    if (conversation.is_owner) return 'owner';
    if (conversation.is_admin) return 'admin';

    const roleFromLocal = localParticipantRoles[currentUserId];
    if (roleFromLocal) return roleFromLocal;

    return 'member';
  }, [conversation, currentUserId, localParticipantRoles]);

  const isGroupOwner = currentUserRole === 'owner';
  const canManageParticipants = currentUserRole === 'owner' || currentUserRole === 'admin';
  const canManageParticipantRoles = currentUserRole === 'owner';

  const closeInfoActionsMenu = useCallback(() => {
    if (!showInfoActionsMenuRef.current) return;
    setInfoActionsMenuClosing(true);
    setTimeout(() => {
      setShowInfoActionsMenu(false);
      setInfoActionsMenuClosing(false);
    }, 140);
  }, []);

  const openInfoPanel = useCallback(() => {
    setShowInfoPanel(true);
    setShowInfoActionsMenu(false);
    setShowInvitePanel(false);
    setInvitePanelVisible(false);
    setInviteSearch('');
    setInviteSelectedIds([]);
    setInviteError(null);
    setMemberActionError(null);
    window.requestAnimationFrame(() => setInfoPanelVisible(true));
  }, []);

  const closeInfoPanel = useCallback(() => {
    setInfoPanelVisible(false);
    setShowInfoActionsMenu(false);
    setShowInvitePanel(false);
    setInvitePanelVisible(false);
  }, []);

  const openGroupSettingsPanel = useCallback(() => {
    setShowGroupSettingsPanel(true);
    window.requestAnimationFrame(() => setGroupSettingsPanelVisible(true));
  }, []);

  const closeGroupSettingsPanel = useCallback(() => {
    setGroupSettingsPanelVisible(false);
  }, []);

  const openInvitePanel = useCallback(() => {
    if (!conversation || conversation.type !== 'group' || !canManageParticipants) return;
    setShowInvitePanel(true);
    setInviteSearch('');
    setInviteSelectedIds([]);
    setInviteError(null);
    setMemberActionError(null);
    window.requestAnimationFrame(() => setInvitePanelVisible(true));
  }, [conversation, canManageParticipants]);

  const closeInvitePanel = useCallback(() => {
    setInvitePanelVisible(false);
    setInviteError(null);
    setInviteSelectedIds([]);
  }, []);

  const handleLeaveGroup = useCallback(async () => {
    if (!conversation || conversation.type !== 'group' || leavingGroup) return;
    if (isGroupOwner) {
      setLeaveGroupError('Сначала передайте права владельца администратору');
      return;
    }

    setLeavingGroup(true);
    setLeaveGroupError(null);
    try {
      await removeParticipant(conversation.id, currentUserId);
      setShowInfoActionsMenu(false);
      closeInfoPanel();
      onLeaveConversation?.(conversation.id);
      onClose();
    } catch (error) {
      if (error instanceof Error && error.message) {
        setLeaveGroupError(error.message);
      } else {
        setLeaveGroupError('Не удалось покинуть группу');
      }
    } finally {
      setLeavingGroup(false);
    }
  }, [conversation, currentUserId, leavingGroup, isGroupOwner, closeInfoPanel, onLeaveConversation, onClose]);

  useEffect(() => {
    if (!showInfoPanel || infoPanelVisible) return;
    const timer = setTimeout(() => setShowInfoPanel(false), 190);
    return () => clearTimeout(timer);
  }, [showInfoPanel, infoPanelVisible]);

  useEffect(() => {
    if (!showInvitePanel || invitePanelVisible) return;
    const timer = setTimeout(() => setShowInvitePanel(false), 180);
    return () => clearTimeout(timer);
  }, [showInvitePanel, invitePanelVisible]);

  useEffect(() => {
    if (!showGroupSettingsPanel || groupSettingsPanelVisible) return;
    const timer = setTimeout(() => setShowGroupSettingsPanel(false), 190);
    return () => clearTimeout(timer);
  }, [showGroupSettingsPanel, groupSettingsPanelVisible]);

  const directPeerId = useMemo(() => {
    if (!conversation || conversation.type !== 'direct') return null;
    const fromParticipants = conversation.participants.find((id) => id !== currentUserId);
    return fromParticipants || friend?.id || null;
  }, [conversation, currentUserId, friend?.id]);

  useEffect(() => {
    if (!subscribe || !directPeerId) return;

    const parsePresencePayload = (
      data: unknown,
      fallbackStatus?: 'online' | 'offline' | 'away' | 'busy',
    ): { userId: number; status?: UserProfileLite['status']; lastSeenAt?: string } | null => {
      const payload = (data && typeof data === 'object') ? (data as Record<string, unknown>) : {};
      const userId = Number(payload.userId ?? payload.user_id ?? payload.id ?? data ?? 0);
      if (!Number.isFinite(userId) || userId <= 0) return null;

      const statusRaw = typeof payload.status === 'string' ? payload.status : fallbackStatus;
      const status =
        statusRaw === 'online' || statusRaw === 'offline' || statusRaw === 'away' || statusRaw === 'busy'
          ? statusRaw
          : undefined;
      const lastSeenAt = typeof payload.last_seen_at === 'string' ? payload.last_seen_at : undefined;

      return { userId, status, lastSeenAt };
    };

    const applyPresenceToPeer = (data: unknown, fallbackStatus?: 'online' | 'offline' | 'away' | 'busy') => {
      const parsed = parsePresencePayload(data, fallbackStatus);
      if (!parsed || parsed.userId !== directPeerId) return;

      setDirectPeerProfile((prev) => {
        const seed: UserProfileLite = prev || {
          id: parsed.userId,
          username: friend?.username || `user_${parsed.userId}`,
          display_name: friend?.custom_name || friend?.display_name || friend?.username || `Пользователь #${parsed.userId}`,
          avatar: friend?.avatar,
          status: (friend?.status as 'online' | 'offline' | 'away' | 'busy' | undefined) || 'offline',
          last_seen_at: friend?.last_seen_at,
        };

        const nextStatus = parsed.status ?? seed.status;
        const nextLastSeen =
          nextStatus === 'online'
            ? undefined
            : nextStatus === 'offline'
              ? parsed.lastSeenAt
              : (parsed.lastSeenAt ?? seed.last_seen_at);

        if (nextStatus === seed.status && nextLastSeen === seed.last_seen_at) {
          return seed;
        }

        return {
          ...seed,
          status: nextStatus,
          last_seen_at: nextLastSeen,
        };
      });
    };

    const offStatus = subscribe('user:status_changed', (data) => applyPresenceToPeer(data));
    const offFriendStatus = subscribe('friend_status_changed', (data) => applyPresenceToPeer(data));
    const offOnline = subscribe('user:online', (data) => applyPresenceToPeer(data, 'online'));
    const offOffline = subscribe('user:offline', (data) => applyPresenceToPeer(data, 'offline'));

    return () => {
      offStatus?.();
      offFriendStatus?.();
      offOnline?.();
      offOffline?.();
    };
  }, [subscribe, directPeerId, friend]);

  useEffect(() => {
    if (!showInfoPanel || !infoPanelVisible || !conversation) return;
    let cancelled = false;

    const loadInfoData = async () => {
      setInfoLoading(true);
      try {
        if (conversation.type === 'group') {
          const participantIdsSource = localParticipantIds.length > 0
            ? localParticipantIds
            : (conversation.participants || []);
          const uniqueIds = Array.from(new Set(participantIdsSource.map((id) => Number(id)).filter(Boolean)));
          const participants = await Promise.all(uniqueIds.map(async (userId) => {
            try {
              const { data } = await api.get(`/users/${userId}`);
              if (!data?.id || !data?.username) return null;
              return {
                id: Number(data.id),
                username: String(data.username),
                display_name: data.display_name as string | undefined,
                avatar: data.avatar as string | undefined,
                status: data.status as 'online' | 'offline' | 'away' | 'busy' | undefined,
                last_seen_at: data.last_seen_at as string | undefined,
              } as UserProfileLite;
            } catch {
              return null;
            }
          }));

          if (!cancelled) {
            setParticipantProfiles(participants.filter((entry): entry is UserProfileLite => Boolean(entry)));
          }
        } else if (directPeerId) {
          if (!friend) {
            try {
              const { data } = await api.get(`/users/${directPeerId}`);
              if (!cancelled && data?.id && data?.username) {
                setDirectPeerProfile({
                  id: Number(data.id),
                  username: String(data.username),
                  display_name: data.display_name as string | undefined,
                  avatar: data.avatar as string | undefined,
                  status: data.status as 'online' | 'offline' | 'away' | 'busy' | undefined,
                  last_seen_at: data.last_seen_at as string | undefined,
                });
              }
            } catch {
              // ignore
            }
          }

          try {
            const allConversations = await getConversations();
            if (!cancelled) {
              setSharedGroups(
                allConversations
                  .filter((item) =>
                    item.type === 'group' &&
                    item.participants.includes(currentUserId) &&
                    item.participants.includes(directPeerId))
                  .sort((a, b) => {
                    const aTs = a.last_message_at ? new Date(a.last_message_at).getTime() : 0;
                    const bTs = b.last_message_at ? new Date(b.last_message_at).getTime() : 0;
                    return bTs - aTs;
                  }),
              );
            }
          } catch {
            if (!cancelled) setSharedGroups([]);
          }
        }
      } finally {
        if (!cancelled) setInfoLoading(false);
      }
    };

    void loadInfoData();
    return () => {
      cancelled = true;
    };
  }, [showInfoPanel, infoPanelVisible, conversation, localParticipantIds, currentUserId, directPeerId, friend]);

  const directPeer = useMemo<UserProfileLite | null>(() => {
    if (!friend && !directPeerProfile) return null;
    if (!friend) return directPeerProfile;

    if (!directPeerProfile) {
      return {
        id: friend.id,
        username: friend.username,
        display_name: friend.custom_name || friend.display_name || friend.username,
        avatar: friend.avatar,
        status: friend.status as 'online' | 'offline' | 'away' | 'busy',
        last_seen_at: friend.last_seen_at,
      };
    }

    const friendStatus = friend.status as 'online' | 'offline' | 'away' | 'busy' | undefined;
    const liveStatus = directPeerProfile.status;
    const mergedStatus =
      liveStatus === 'online' || friendStatus !== 'online'
        ? (liveStatus || friendStatus)
        : friendStatus;

    const mergedLastSeen =
      mergedStatus === 'online'
        ? undefined
        : (directPeerProfile.last_seen_at || friend.last_seen_at);

    return {
      id: friend.id,
      username: friend.username,
      display_name: friend.custom_name || friend.display_name || directPeerProfile.display_name || friend.username,
      avatar: friend.avatar || directPeerProfile.avatar,
      status: mergedStatus,
      last_seen_at: mergedLastSeen,
    };
  }, [friend, directPeerProfile]);

  const displayName = conversation?.name || displayNameFromUser(directPeer) || 'Диалог';

  const formatLastSeen = useCallback((lastSeenAt?: string) => {
    if (!lastSeenAt) return 'Был(а) недавно';
    const deltaMs = Date.now() - new Date(lastSeenAt).getTime();
    if (Number.isNaN(deltaMs) || deltaMs < 0) return 'Был(а) недавно';
    const mins = Math.floor(deltaMs / 60000);
    if (mins < 1) return 'Был(а) в сети только что';
    if (mins < 60) return `Был(а) в сети ${mins} мин назад`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `Был(а) в сети ${hours} ч назад`;
    return `Был(а) в сети ${Math.floor(hours / 24)} дн назад`;
  }, []);

  const getPresenceLabel = useCallback((status?: string, lastSeenAt?: string) => {
    if (status === 'online') return 'В сети';
    if (status === 'busy') return 'Занят(а)';
    if (status === 'away') return 'Недавно в сети';
    return formatLastSeen(lastSeenAt);
  }, [formatLastSeen]);

  const friendDisplayName = useCallback((user: Friend) => user.custom_name || user.display_name || user.username, []);
  const friendPresenceText = useCallback((user: Friend) => getPresenceLabel(user.status, user.last_seen_at), [getPresenceLabel]);

  const groupParticipantCount = conversation?.type === 'group'
    ? (localParticipantCount || conversation.participant_count || localParticipantIds.length || conversation.participants.length)
    : 0;
  const hasRecentPeerActivity = peerLastActivityAt !== null && (Date.now() - peerLastActivityAt) < 2 * 60 * 1000;
  const presenceText = conversation?.type === 'group'
    ? `${groupParticipantCount} участников`
    : (hasRecentPeerActivity ? 'В сети' : getPresenceLabel(directPeer?.status, directPeer?.last_seen_at));

  const inviteCandidates = useMemo(() => {
    if (!conversation || conversation.type !== 'group') return [] as Friend[];
    const participantsSet = new Set(localParticipantIds);
    return friends
      .filter((user) => user.id !== currentUserId && !participantsSet.has(user.id))
      .sort((a, b) => {
        if (a.status === b.status) return friendDisplayName(a).localeCompare(friendDisplayName(b), 'ru');
        if (a.status === 'online') return -1;
        if (b.status === 'online') return 1;
        if (a.status === 'away' && b.status === 'offline') return -1;
        if (b.status === 'away' && a.status === 'offline') return 1;
        return 0;
      });
  }, [conversation, localParticipantIds, friends, currentUserId, friendDisplayName]);

  const filteredInviteCandidates = useMemo(() => {
    const query = inviteSearch.trim().toLowerCase();
    if (!query) return inviteCandidates;
    return inviteCandidates.filter((user) => {
      const byName = friendDisplayName(user).toLowerCase().includes(query);
      const byUsername = user.username.toLowerCase().includes(query);
      return byName || byUsername;
    });
  }, [inviteSearch, inviteCandidates, friendDisplayName]);

  const toggleInviteSelection = useCallback((userId: number) => {
    setInviteSelectedIds((prev) => prev.includes(userId)
      ? prev.filter((id) => id !== userId)
      : [...prev, userId],
    );
  }, []);

  const handleInviteSubmit = useCallback(async () => {
    if (!conversation || conversation.type !== 'group' || !canManageParticipants) return;
    const selected = inviteSelectedIds.filter(Boolean);
    if (selected.length === 0) return;

    setInviting(true);
    setInviteError(null);

    const addedIds: number[] = [];
    let firstError = '';

    for (const userId of selected) {
      try {
        const updatedConversation = await addParticipant(conversation.id, userId);
        applyConversationParticipantState(updatedConversation);
        onConversationUpdated?.(updatedConversation);
        addedIds.push(userId);
      } catch (error) {
        if (!firstError) {
          if (error instanceof Error && error.message) firstError = error.message;
          else firstError = 'Не удалось добавить одного или нескольких участников';
        }
      }
    }

    if (addedIds.length > 0) {
      setParticipantProfiles((prev) => {
        const existingIds = new Set(prev.map((profile) => profile.id));
        const additions = addedIds
          .map((id) => friends.find((user) => user.id === id))
          .filter((user): user is Friend => Boolean(user))
          .filter((user) => !existingIds.has(user.id))
          .map((user) => ({
            id: user.id,
            username: user.username,
            display_name: friendDisplayName(user),
            avatar: user.avatar,
            status: user.status as 'online' | 'offline' | 'away' | 'busy',
            last_seen_at: user.last_seen_at,
          } as UserProfileLite));
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
    }

    if (addedIds.length === selected.length) {
      closeInvitePanel();
    } else {
      setInviteSelectedIds((prev) => prev.filter((id) => !addedIds.includes(id)));
      setInviteError(firstError || 'Не удалось добавить одного или нескольких участников');
    }

    setInviting(false);
  }, [
    conversation,
    inviteSelectedIds,
    friends,
    friendDisplayName,
    closeInvitePanel,
    canManageParticipants,
    applyConversationParticipantState,
    onConversationUpdated,
  ]);

  const getMemberRole = useCallback((userId: number): GroupRole => {
    return localParticipantRoles[userId] || 'member';
  }, [localParticipantRoles]);

  const handleParticipantRoleUpdate = useCallback(async (userId: number, role: 'admin' | 'moderator' | 'member') => {
    if (!conversation || conversation.type !== 'group' || !canManageParticipantRoles) return;

    setRoleUpdatingUserId(userId);
    setMemberActionError(null);
    try {
      const updatedConversation = await updateParticipantRole(conversation.id, userId, role);
      applyConversationParticipantState(updatedConversation);
      onConversationUpdated?.(updatedConversation);
    } catch (error) {
      if (error instanceof Error && error.message) {
        setMemberActionError(error.message);
      } else {
        setMemberActionError('Не удалось обновить роль участника');
      }
    } finally {
      setRoleUpdatingUserId(null);
    }
  }, [conversation, canManageParticipantRoles, applyConversationParticipantState, onConversationUpdated]);

  const handleParticipantRemove = useCallback(async (userId: number) => {
    if (!conversation || conversation.type !== 'group' || !canManageParticipants) return;

    setRoleUpdatingUserId(userId);
    setMemberActionError(null);
    try {
      const updatedConversation = await removeParticipant(conversation.id, userId);
      applyConversationParticipantState(updatedConversation);
      onConversationUpdated?.(updatedConversation);
      setParticipantProfiles((prev) => prev.filter((profile) => profile.id !== userId));
    } catch (error) {
      if (error instanceof Error && error.message) {
        setMemberActionError(error.message);
      } else {
        setMemberActionError('Не удалось удалить участника');
      }
    } finally {
      setRoleUpdatingUserId(null);
    }
  }, [conversation, canManageParticipants, applyConversationParticipantState, onConversationUpdated]);

  const handleConversationInfoUpdate = useCallback(async (data: { name: string; description: string }) => {
    if (!conversation) return;
    const updated = await updateConversation(conversation.id, data);
    onConversationUpdated?.(updated);
  }, [conversation, onConversationUpdated]);

  const handleGroupAvatarChange = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !conversation || conversation.type !== 'group') return;
    if (!file.type.startsWith('image/')) return;
    setGroupAvatarUploading(true);
    try {
      const uploaded = await uploadFile(file);
      const updated = await updateConversation(conversation.id, { avatar: uploaded.url });
      onConversationUpdated?.(updated);
    } catch {
      // silent - can show toast later
    } finally {
      setGroupAvatarUploading(false);
      if (groupAvatarInputRef.current) groupAvatarInputRef.current.value = '';
    }
  }, [conversation, onConversationUpdated]);

  const infoCollections = useMemo(() => {
    const media: { id: string; url: string; kind: 'image' | 'video'; created_at: string }[] = [];
    const files: { id: string; url: string; name: string; created_at: string }[] = [];
    const links: { id: string; url: string; created_at: string }[] = [];
    const voice: { id: string; url: string; duration?: number; created_at: string }[] = [];

    const seenMedia = new Set<string>();
    const seenFiles = new Set<string>();
    const seenLinks = new Set<string>();
    const seenVoice = new Set<string>();

    for (const msg of messages) {
      const attachments = parseAttachments(msg.attachment);
      for (const attachment of attachments) {
        if (!attachment.url) continue;
        const kind = attachmentType(attachment, msg.type, msg.message);
        const resolvedUrl = resolveAttachmentUrl(attachment.url);
        const name = attachment.name || msg.message || 'Файл';
        const createdAt = msg.created_at;

        if (msg.type === 'voice' || kind === 'audio') {
          const key = `${msg.id}:${resolvedUrl}`;
          if (!seenVoice.has(key)) {
            seenVoice.add(key);
            voice.push({ id: key, url: resolvedUrl, duration: msg.voice_duration, created_at: createdAt });
          }
          continue;
        }

        if (kind === 'image' || kind === 'video') {
          const key = `${msg.id}:${resolvedUrl}`;
          if (!seenMedia.has(key)) {
            seenMedia.add(key);
            media.push({ id: key, url: resolvedUrl, kind, created_at: createdAt });
          }
          continue;
        }

        const fileKey = `${msg.id}:${resolvedUrl}`;
        if (!seenFiles.has(fileKey)) {
          seenFiles.add(fileKey);
          files.push({ id: fileKey, url: resolvedUrl, name, created_at: createdAt });
        }
      }

      const textLinks = (msg.message || '').match(URL_REGEX) || [];
      for (const link of textLinks) {
        const key = `${msg.id}:${link}`;
        if (!seenLinks.has(key)) {
          seenLinks.add(key);
          links.push({ id: key, url: link, created_at: msg.created_at });
        }
      }
      if (msg.link_preview?.url) {
        const key = `${msg.id}:${msg.link_preview.url}`;
        if (!seenLinks.has(key)) {
          seenLinks.add(key);
          links.push({ id: key, url: msg.link_preview.url, created_at: msg.created_at });
        }
      }
    }

    const byDateDesc = <T extends { created_at: string }>(items: T[]) =>
      items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return {
      media: byDateDesc(media),
      files: byDateDesc(files),
      links: byDateDesc(links),
      voice: byDateDesc(voice),
      mediaImages: media.filter((item) => item.kind === 'image').map((item) => item.url),
    };
  }, [messages]);

  const infoTabs = useMemo<Array<{ id: InfoTabId; label: string }>>(() => {
    const base = [
      { id: 'media' as const, label: 'Медиа' },
      { id: 'files' as const, label: 'Файлы' },
      { id: 'links' as const, label: 'Ссылки' },
      { id: 'voice' as const, label: 'Голосовые' },
    ];

    if (conversation?.type === 'group') {
      return [...base, { id: 'members' as const, label: 'Участники' }];
    }
    return [...base, { id: 'shared' as const, label: 'Общие группы' }];
  }, [conversation?.type]);

  useEffect(() => {
    const index = infoTabs.findIndex((tab) => tab.id === infoTab);
    const tabElement = tabRefs.current[index];
    const container = tabContainerRef.current;
    if (!tabElement || !container) return;
    const elementRect = tabElement.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    setTabIndicator({ left: elementRect.left - containerRect.left + container.scrollLeft, width: elementRect.width });
  }, [infoTab, infoTabs]);

  const toggleInfoActionsMenu = useCallback(() => {
    if (showInfoActionsMenu) {
      closeInfoActionsMenu();
    } else {
      setShowInfoActionsMenu(true);
    }
  }, [closeInfoActionsMenu, showInfoActionsMenu]);

  return {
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
    inviteCandidatesCount: inviteCandidates.length,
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
  };
}
