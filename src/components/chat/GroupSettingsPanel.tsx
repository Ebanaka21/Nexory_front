import React, { useState, useEffect, useCallback, useRef } from 'react';
import { avatarGradient } from '../../utils/avatarColor';
import {
  type Conversation,
  type GroupPermissions,
  type PermissionKey,
  type BannedUser,
  muteParticipant,
  banParticipant,
  unbanParticipant,
  getBannedUsers,
  getGroupPermissions,
  updateGroupPermissions,
  updateParticipantRole,
} from '../../api/conversations';

export interface UserProfileLite {
  id: number;
  username: string;
  display_name?: string;
  avatar?: string;
  status?: 'online' | 'offline' | 'away' | 'busy';
  last_seen_at?: string;
}

type GroupRole = 'owner' | 'admin' | 'moderator' | 'member';
type TabId = 'members' | 'permissions' | 'settings' | 'bans';
type PermRole = 'admin' | 'moderator' | 'member';
type MuteDuration = '10m' | '1h' | '1d' | 'forever';

interface PermMeta {
  key: PermissionKey;
  label: string;
  icon: string;
  description: string;
}

const PERMISSION_META: PermMeta[] = [
  { key: 'send_messages', label: 'Отправлять сообщения', icon: 'bx-message-rounded', description: 'Разрешить отправку текстовых сообщений' },
  { key: 'send_media', label: 'Отправлять медиа', icon: 'bx-image-alt', description: 'Разрешить отправку фото и видео' },
  { key: 'send_stickers', label: 'Стикеры и GIF', icon: 'bx-smile', description: 'Разрешить отправку стикеров и GIF' },
  { key: 'pin_messages', label: 'Закреплять сообщения', icon: 'bx-pin', description: 'Разрешить закреплять сообщения в чате' },
  { key: 'add_members', label: 'Добавлять участников', icon: 'bx-user-plus', description: 'Разрешить приглашать новых участников' },
  { key: 'change_group_info', label: 'Менять инфо группы', icon: 'bx-edit-alt', description: 'Разрешить изменять название и описание' },
  { key: 'delete_messages', label: 'Удалять сообщения', icon: 'bx-trash', description: 'Разрешить удалять сообщения других' },
  { key: 'mute_members', label: 'Мутить участников', icon: 'bxs-microphone-off', description: 'Разрешить отключать голос участников' },
];

const DEFAULT_PERMISSIONS: GroupPermissions = {
  admin: {
    send_messages: true, send_media: true, send_stickers: true, pin_messages: true,
    add_members: true, change_group_info: true, delete_messages: true, mute_members: true,
  },
  moderator: {
    send_messages: true, send_media: true, send_stickers: true, pin_messages: true,
    add_members: false, change_group_info: false, delete_messages: true, mute_members: true,
  },
  member: {
    send_messages: true, send_media: true, send_stickers: true, pin_messages: false,
    add_members: false, change_group_info: false, delete_messages: false, mute_members: false,
  },
};

const ROLE_LABELS: Record<GroupRole, string> = {
  owner: 'Владелец',
  admin: 'Администратор',
  moderator: 'Модератор',
  member: 'Участник',
};

const MUTE_OPTIONS: { value: MuteDuration; label: string }[] = [
  { value: '10m', label: '10 минут' },
  { value: '1h', label: '1 час' },
  { value: '1d', label: '1 день' },
  { value: 'forever', label: 'Навсегда' },
];

function roleBadgeClass(role: GroupRole): string {
  switch (role) {
    case 'owner': return 'bg-[#5b3f93]/35 text-[#d7c2ff] border-[#7351bd]/35';
    case 'admin': return 'bg-[#385590]/30 text-[#b9d6ff] border-[#4c70b5]/35';
    case 'moderator': return 'bg-[#1d5c3e]/40 text-[#86efac] border-[#22863a]/35';
    default: return 'bg-white/5 text-[#aeb4be] border-white/10';
  }
}

function getDisplayName(user: UserProfileLite): string {
  return user.display_name || user.username || `User #${user.id}`;
}

function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      disabled={disabled}
      className={`relative flex-shrink-0 w-10 h-[22px] rounded-full transition-colors duration-200 focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed ${
        checked ? 'bg-[#5865f2]' : 'bg-white/15'
      }`}
    >
      <span
        className={`absolute top-[3px] left-[3px] w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-[18px]' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

interface GroupSettingsPanelProps {
  conversation: Conversation;
  currentUserId: number;
  currentUserRole: GroupRole;
  participantProfiles: UserProfileLite[];
  show: boolean;
  visible: boolean;
  onClose: () => void;
  onParticipantRoleUpdate: (userId: number, role: 'admin' | 'moderator' | 'member') => Promise<void>;
  onParticipantRemove: (userId: number) => Promise<void>;
  onConversationUpdate: (data: { name: string; description: string }) => Promise<void>;
}

export default function GroupSettingsPanel({
  conversation,
  currentUserId,
  currentUserRole,
  participantProfiles,
  show,
  visible,
  onClose,
  onParticipantRoleUpdate,
  onParticipantRemove,
  onConversationUpdate,
}: GroupSettingsPanelProps) {
  const [activeTab, setActiveTab] = useState<TabId>('members');
  const [memberSearch, setMemberSearch] = useState('');
  const [openMenuUserId, setOpenMenuUserId] = useState<number | null>(null);
  const [muteMenuUserId, setMuteMenuUserId] = useState<number | null>(null);
  const [loadingUserId, setLoadingUserId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Permissions tab
  const [permRole, setPermRole] = useState<PermRole>('moderator');
  const [permissions, setPermissions] = useState<GroupPermissions>(DEFAULT_PERMISSIONS);
  const [permsLoading, setPermsLoading] = useState(false);
  const [permsSaving, setPermsSaving] = useState(false);
  const [permsModified, setPermsModified] = useState(false);
  const [permsError, setPermsError] = useState<string | null>(null);

  // Settings tab
  const [groupName, setGroupName] = useState(conversation.name || '');
  const [groupDescription, setGroupDescription] = useState(conversation.description || '');
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Bans tab
  const [bannedUsers, setBannedUsers] = useState<BannedUser[]>([]);
  const [bansLoading, setBansLoading] = useState(false);
  const [unbanning, setUnbanning] = useState<number | null>(null);

  const menuContainerRef = useRef<HTMLDivElement>(null);

  const isOwner = currentUserRole === 'owner';
  const isAdmin = currentUserRole === 'admin';
  const isModerator = currentUserRole === 'moderator';
  const canManage = isOwner || isAdmin;

  // Close menus on outside click
  useEffect(() => {
    if (!openMenuUserId && !muteMenuUserId) return;
    function handleClick(e: MouseEvent) {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuUserId(null);
        setMuteMenuUserId(null);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [openMenuUserId, muteMenuUserId]);

  // Load permissions when tab opens
  useEffect(() => {
    if (activeTab !== 'permissions') return;
    setPermsLoading(true);
    setPermsError(null);
    getGroupPermissions(conversation.id)
      .then(p => setPermissions(p))
      .catch(() => setPermissions(DEFAULT_PERMISSIONS))
      .finally(() => setPermsLoading(false));
  }, [activeTab, conversation.id]);

  // Load bans when tab opens
  useEffect(() => {
    if (activeTab !== 'bans') return;
    setBansLoading(true);
    getBannedUsers(conversation.id)
      .then(users => setBannedUsers(users))
      .catch(() => setBannedUsers([]))
      .finally(() => setBansLoading(false));
  }, [activeTab, conversation.id]);

  // Sync settings fields with conversation prop
  useEffect(() => {
    setGroupName(conversation.name || '');
    setGroupDescription(conversation.description || '');
  }, [conversation.name, conversation.description]);

  // Reset on open
  useEffect(() => {
    if (!show) return;
    setActiveTab('members');
    setMemberSearch('');
    setOpenMenuUserId(null);
    setMuteMenuUserId(null);
    setActionError(null);
    setPermsModified(false);
    setSettingsSaved(false);
    setSettingsError(null);
  }, [show]);

  const getMemberRole = useCallback((userId: number): GroupRole => {
    if (userId === conversation.creator_id) return 'owner';
    const role = conversation.participant_roles?.[String(userId)];
    if (role === 'admin') return 'admin';
    if (role === 'moderator') return 'moderator';
    return 'member';
  }, [conversation]);

  const canActOnUser = useCallback((targetRole: GroupRole) => {
    if (targetRole === 'owner') return { changeRole: false, mute: false, kick: false, ban: false };
    const changeRole = isOwner || (isAdmin && targetRole !== 'admin');
    const mute = isOwner || isAdmin || (isModerator && targetRole === 'member');
    const kick = isOwner || (isAdmin && targetRole !== 'admin') || (isModerator && targetRole === 'member');
    const ban = isOwner || (isAdmin && targetRole !== 'admin');
    return { changeRole, mute, kick, ban };
  }, [isOwner, isAdmin, isModerator]);

  const handleRoleChange = useCallback(async (userId: number, role: 'admin' | 'moderator' | 'member') => {
    setLoadingUserId(userId);
    setOpenMenuUserId(null);
    setActionError(null);
    try {
      await onParticipantRoleUpdate(userId, role);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Ошибка изменения роли');
    } finally {
      setLoadingUserId(null);
    }
  }, [onParticipantRoleUpdate]);

  const handleMute = useCallback(async (userId: number, duration: MuteDuration) => {
    setLoadingUserId(userId);
    setMuteMenuUserId(null);
    setOpenMenuUserId(null);
    setActionError(null);
    try {
      await muteParticipant(conversation.id, userId, duration);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Ошибка мута участника');
    } finally {
      setLoadingUserId(null);
    }
  }, [conversation.id]);

  const handleKick = useCallback(async (userId: number) => {
    setLoadingUserId(userId);
    setOpenMenuUserId(null);
    setActionError(null);
    try {
      await onParticipantRemove(userId);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Ошибка исключения участника');
    } finally {
      setLoadingUserId(null);
    }
  }, [onParticipantRemove]);

  const handleBan = useCallback(async (userId: number) => {
    setLoadingUserId(userId);
    setOpenMenuUserId(null);
    setActionError(null);
    try {
      await banParticipant(conversation.id, userId);
      await onParticipantRemove(userId);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Ошибка блокировки участника');
    } finally {
      setLoadingUserId(null);
    }
  }, [conversation.id, onParticipantRemove]);

  const handleUnban = useCallback(async (userId: number) => {
    setUnbanning(userId);
    try {
      await unbanParticipant(conversation.id, userId);
      setBannedUsers(prev => prev.filter(u => u.id !== userId));
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Ошибка разблокировки');
    } finally {
      setUnbanning(null);
    }
  }, [conversation.id]);

  const togglePermission = useCallback((role: PermRole, key: PermissionKey) => {
    setPermissions(prev => ({
      ...prev,
      [role]: { ...prev[role], [key]: !prev[role][key] },
    }));
    setPermsModified(true);
  }, []);

  const handleSavePermissions = useCallback(async () => {
    setPermsSaving(true);
    setPermsError(null);
    try {
      await updateGroupPermissions(conversation.id, permissions);
      setPermsModified(false);
    } catch (e) {
      setPermsError(e instanceof Error ? e.message : 'Ошибка сохранения прав');
    } finally {
      setPermsSaving(false);
    }
  }, [conversation.id, permissions]);

  const handleSaveSettings = useCallback(async () => {
    setSettingsSaving(true);
    setSettingsError(null);
    try {
      await onConversationUpdate({ name: groupName.trim(), description: groupDescription.trim() });
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 2500);
    } catch (e) {
      setSettingsError(e instanceof Error ? e.message : 'Ошибка сохранения');
    } finally {
      setSettingsSaving(false);
    }
  }, [onConversationUpdate, groupName, groupDescription]);

  const filteredMembers = participantProfiles.filter(m => {
    if (!memberSearch.trim()) return true;
    const q = memberSearch.toLowerCase();
    return getDisplayName(m).toLowerCase().includes(q) || m.username.toLowerCase().includes(q);
  });

  const settingsUnchanged =
    groupName.trim() === (conversation.name || '') &&
    groupDescription.trim() === (conversation.description || '');

  const tabs: { id: TabId; label: string; icon: string }[] = [
    { id: 'members', label: 'Участники', icon: 'bx-group' },
    { id: 'permissions', label: 'Права', icon: 'bx-shield' },
    { id: 'settings', label: 'Настройки', icon: 'bx-cog' },
    ...(canManage ? [{ id: 'bans' as TabId, label: 'Блокировки', icon: 'bx-block' }] : []),
  ];

  if (!show) return null;

  return (
    <div
      className={`absolute inset-0 z-30 transition-colors duration-200 ${visible ? 'bg-black/45 md:bg-black/20' : 'bg-black/0 pointer-events-none'}`}
      onClick={onClose}
    >
      <div
        className={`absolute right-0 top-0 h-full w-full sm:w-[360px] md:w-[390px] bg-[#111111] border-l border-white/10 shadow-2xl flex flex-col overflow-hidden transform-gpu transition-all duration-200 ease-out ${
          visible ? 'translate-x-0 opacity-100' : 'translate-x-8 opacity-0 pointer-events-none'
        }`}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="h-[74px] px-5 border-b border-white/10 bg-[#111111] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-[#5865f2]/15 flex items-center justify-center">
              <i className="bx bx-cog text-[#818cf8] text-lg" />
            </div>
            <h3 className="text-white text-lg font-bold">Настройки группы</h3>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full border border-transparent hover:border-white/10 hover:bg-white/10 text-[#b9bbbe] hover:text-white transition-colors flex items-center justify-center"
          >
            <i className="bx bx-x text-2xl" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-4 py-2.5 border-b border-white/5 shrink-0">
          <div className="flex gap-1 bg-white/[0.04] rounded-xl p-1">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#5865f2] text-white shadow-sm'
                    : 'text-[#6b7280] hover:text-[#b9bbbe] hover:bg-white/5'
                }`}
              >
                <i className={`bx ${tab.icon} text-sm`} />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto min-h-0">

          {/* ─── MEMBERS TAB ─── */}
          {activeTab === 'members' && (
            <div className="flex flex-col h-full">
              <div className="px-4 pt-3 pb-2 shrink-0">
                <div className="relative">
                  <i className="bx bx-search absolute left-3 top-1/2 -translate-y-1/2 text-[#4b5563] text-sm" />
                  <input
                    type="text"
                    placeholder="Поиск участников..."
                    value={memberSearch}
                    onChange={e => setMemberSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-white/[0.04] border border-white/[0.07] rounded-xl text-sm text-white placeholder-[#4b5563] focus:outline-none focus:border-[#5865f2]/50 transition-colors"
                  />
                </div>
                <p className="text-xs text-[#4b5563] mt-2 px-0.5">
                  {filteredMembers.length} {filteredMembers.length === 1 ? 'участник' : 'участников'}
                </p>
              </div>

              {actionError && (
                <div className="mx-4 mb-2 px-3 py-2 bg-[#f23f43]/10 border border-[#f23f43]/20 rounded-xl text-xs text-[#f23f43] flex items-center gap-2">
                  <i className="bx bx-error-circle shrink-0" />
                  {actionError}
                </div>
              )}

              <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-1" ref={menuContainerRef}>
                {filteredMembers.map(member => {
                  const role = getMemberRole(member.id);
                  const isSelf = member.id === currentUserId;
                  const { changeRole, mute, kick, ban } = canActOnUser(role);
                  const hasActions = !isSelf && (changeRole || mute || kick || ban);
                  const isLoading = loadingUserId === member.id;
                  const menuOpen = openMenuUserId === member.id;
                  const muteOpen = muteMenuUserId === member.id;

                  return (
                    <div
                      key={member.id}
                      className="relative flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05] hover:bg-white/[0.06] transition-colors"
                    >
                      {/* Avatar */}
                      <div className="relative shrink-0">
                        {member.avatar ? (
                          <img src={member.avatar} alt="" className="w-9 h-9 rounded-full object-cover" />
                        ) : (
                          <div className="w-9 h-9 rounded-full flex items-center justify-center text-white font-semibold text-sm" style={{ background: avatarGradient(member.username || getDisplayName(member)) }}>
                            {getDisplayName(member).charAt(0).toUpperCase()}
                          </div>
                        )}
                        {member.status === 'online' && (
                          <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-[#3ba55c] rounded-full border-2 border-[#111111]" />
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white font-medium truncate">
                          {getDisplayName(member)}
                          {isSelf && <span className="ml-1.5 text-[10px] text-[#4b5563] font-normal">вы</span>}
                        </p>
                        <p className="text-xs text-[#4b5563] truncate">@{member.username}</p>
                      </div>

                      {/* Role badge */}
                      <span className={`px-2 py-0.5 rounded-lg border text-[10px] leading-4 font-medium shrink-0 ${roleBadgeClass(role)}`}>
                        {ROLE_LABELS[role]}
                      </span>

                      {/* Action trigger */}
                      {hasActions && (
                        <div className="relative shrink-0">
                          <button
                            onClick={() => {
                              if (menuOpen) { setOpenMenuUserId(null); setMuteMenuUserId(null); }
                              else { setOpenMenuUserId(member.id); setMuteMenuUserId(null); }
                            }}
                            disabled={isLoading}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                              menuOpen ? 'bg-white/10 text-white' : 'text-[#4b5563] hover:text-[#b9bbbe] hover:bg-white/5'
                            } disabled:opacity-40`}
                          >
                            {isLoading
                              ? <i className="bx bx-loader-alt bx-spin text-sm" />
                              : <i className="bx bx-dots-vertical-rounded text-sm" />
                            }
                          </button>

                          {/* Action menu */}
                          {menuOpen && !muteOpen && (
                            <div className="absolute right-0 top-full mt-1.5 w-52 bg-[#161618]/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                              {changeRole && (
                                <>
                                  {role !== 'admin' && (
                                    <button
                                      onClick={() => handleRoleChange(member.id, 'admin')}
                                      className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3 transition-colors"
                                    >
                                      <i className="bx bx-shield text-[#b9d6ff] text-base" />
                                      Сделать администратором
                                    </button>
                                  )}
                                  {role !== 'moderator' && (
                                    <button
                                      onClick={() => handleRoleChange(member.id, 'moderator')}
                                      className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3 transition-colors"
                                    >
                                      <i className="bx bx-shield-quarter text-[#86efac] text-base" />
                                      Сделать модератором
                                    </button>
                                  )}
                                  {role !== 'member' && (
                                    <button
                                      onClick={() => handleRoleChange(member.id, 'member')}
                                      className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3 transition-colors"
                                    >
                                      <i className="bx bx-user text-[#aeb4be] text-base" />
                                      Сделать участником
                                    </button>
                                  )}
                                  <div className="h-px bg-white/5 my-1 mx-3" />
                                </>
                              )}

                              {mute && (
                                <button
                                  onClick={() => setMuteMenuUserId(member.id)}
                                  className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3 transition-colors"
                                >
                                  <i className="bx bxs-microphone-off text-[#faa61a] text-base" />
                                  Замутить
                                  <i className="bx bx-chevron-right ml-auto text-[#4b5563]" />
                                </button>
                              )}

                              {kick && (
                                <button
                                  onClick={() => handleKick(member.id)}
                                  className="w-full text-left px-4 py-2.5 text-sm text-[#f38b8d] hover:bg-[#f23f43]/10 flex items-center gap-3 transition-colors"
                                >
                                  <i className="bx bx-user-minus text-base" />
                                  Исключить
                                </button>
                              )}

                              {ban && (
                                <button
                                  onClick={() => handleBan(member.id)}
                                  className="w-full text-left px-4 py-2.5 text-sm text-[#f38b8d] hover:bg-[#f23f43]/10 flex items-center gap-3 transition-colors"
                                >
                                  <i className="bx bx-block text-base" />
                                  Заблокировать
                                </button>
                              )}
                            </div>
                          )}

                          {/* Mute duration submenu */}
                          {muteOpen && (
                            <div className="absolute right-0 top-full mt-1.5 w-44 bg-[#161618]/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                              <p className="px-4 py-2 text-[10px] text-[#4b5563] font-semibold uppercase tracking-wider border-b border-white/5 mb-1">
                                Длительность
                              </p>
                              {MUTE_OPTIONS.map(opt => (
                                <button
                                  key={opt.value}
                                  onClick={() => handleMute(member.id, opt.value)}
                                  className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3 transition-colors"
                                >
                                  <i className="bx bx-time-five text-[#faa61a] text-base" />
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {filteredMembers.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <i className="bx bx-search text-5xl text-[#2a2a2e] mb-3" />
                    <p className="text-sm text-[#4b5563]">Участники не найдены</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ─── PERMISSIONS TAB ─── */}
          {activeTab === 'permissions' && (
            <div className="flex flex-col h-full">
              {/* Role selector */}
              <div className="px-4 pt-4 pb-3 shrink-0">
                <p className="text-[10px] text-[#4b5563] uppercase tracking-widest font-semibold mb-2.5">Роль</p>
                <div className="flex gap-1.5">
                  {(['admin', 'moderator', 'member'] as PermRole[]).map(r => (
                    <button
                      key={r}
                      onClick={() => setPermRole(r)}
                      className={`flex-1 px-2 py-2 rounded-xl text-xs font-medium transition-all border ${
                        permRole === r
                          ? r === 'admin'
                            ? 'bg-[#385590]/40 text-[#b9d6ff] border-[#4c70b5]/50'
                            : r === 'moderator'
                              ? 'bg-[#1d5c3e]/40 text-[#86efac] border-[#22863a]/50'
                              : 'bg-white/10 text-white border-white/20'
                          : 'bg-white/[0.03] text-[#4b5563] border-white/[0.05] hover:bg-white/[0.07] hover:text-[#6b7280]'
                      }`}
                    >
                      {r === 'admin' ? 'Администратор' : r === 'moderator' ? 'Модератор' : 'Участник'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-px bg-white/[0.05] mx-4" />

              {permsLoading ? (
                <div className="flex-1 flex items-center justify-center">
                  <i className="bx bx-loader-alt bx-spin text-3xl text-[#5865f2]" />
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
                  {PERMISSION_META.map(({ key, label, icon, description }) => {
                    const checked = permissions[permRole]?.[key] ?? false;
                    const isClickable = canManage && !(permRole === 'admin' && (key === 'send_messages' || key === 'send_media'));
                    return (
                      <div
                        key={key}
                        className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-colors ${
                          isClickable ? 'hover:bg-white/[0.04] cursor-pointer' : 'opacity-45'
                        }`}
                        onClick={isClickable ? () => togglePermission(permRole, key) : undefined}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          checked ? 'bg-[#5865f2]/20 text-[#818cf8]' : 'bg-white/[0.04] text-[#3a3a45]'
                        }`}>
                          <i className={`bx ${icon} text-base`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-white font-medium leading-snug">{label}</p>
                          <p className="text-xs text-[#4b5563] mt-0.5 leading-relaxed">{description}</p>
                        </div>
                        <Toggle
                          checked={checked}
                          onChange={() => isClickable && togglePermission(permRole, key)}
                          disabled={!isClickable}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {canManage && (
                <div className="px-4 py-3 border-t border-white/[0.05] shrink-0">
                  {permsError && (
                    <p className="text-xs text-[#f23f43] mb-2 px-1">{permsError}</p>
                  )}
                  <button
                    onClick={handleSavePermissions}
                    disabled={!permsModified || permsSaving}
                    className="w-full px-4 py-2.5 bg-[#5865f2] hover:bg-[#4752c4] disabled:bg-white/[0.06] disabled:text-[#3a3a45] disabled:cursor-not-allowed text-white rounded-xl text-sm font-medium transition-colors"
                  >
                    {permsSaving ? (
                      <span className="flex items-center justify-center gap-2">
                        <i className="bx bx-loader-alt bx-spin" />
                        Сохранение...
                      </span>
                    ) : 'Сохранить изменения'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ─── SETTINGS TAB ─── */}
          {activeTab === 'settings' && (
            <div className="px-4 pt-4 pb-6 space-y-5">
              <div>
                <label className="text-[10px] text-[#4b5563] uppercase tracking-widest font-semibold block mb-2">
                  Название группы
                </label>
                <input
                  type="text"
                  value={groupName}
                  onChange={e => setGroupName(e.target.value)}
                  disabled={!canManage}
                  placeholder="Введите название..."
                  maxLength={80}
                  className="w-full px-3.5 py-2.5 bg-white/[0.04] border border-white/[0.07] rounded-xl text-sm text-white placeholder-[#3a3a45] focus:outline-none focus:border-[#5865f2]/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                />
                <p className="text-right text-xs text-[#3a3a45] mt-1">{groupName.length}/80</p>
              </div>

              <div>
                <label className="text-[10px] text-[#4b5563] uppercase tracking-widest font-semibold block mb-2">
                  Описание
                </label>
                <textarea
                  value={groupDescription}
                  onChange={e => setGroupDescription(e.target.value)}
                  disabled={!canManage}
                  placeholder="Расскажите о группе..."
                  maxLength={300}
                  rows={4}
                  className="w-full px-3.5 py-2.5 bg-white/[0.04] border border-white/[0.07] rounded-xl text-sm text-white placeholder-[#3a3a45] focus:outline-none focus:border-[#5865f2]/50 disabled:opacity-50 disabled:cursor-not-allowed resize-none transition-colors"
                />
                <p className="text-right text-xs text-[#3a3a45] mt-1">{groupDescription.length}/300</p>
              </div>

              {!canManage && (
                <p className="text-xs text-[#4b5563] flex items-center gap-2 px-1">
                  <i className="bx bx-lock-alt" />
                  Только администраторы могут изменять настройки
                </p>
              )}

              {canManage && (
                <div className="pt-1">
                  {settingsError && (
                    <p className="text-xs text-[#f23f43] mb-3 px-1">{settingsError}</p>
                  )}
                  <button
                    onClick={handleSaveSettings}
                    disabled={settingsSaving || settingsUnchanged}
                    className={`w-full px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:cursor-not-allowed ${
                      settingsSaved
                        ? 'bg-[#3ba55c]/20 text-[#3ba55c] border border-[#3ba55c]/25'
                        : 'bg-[#5865f2] hover:bg-[#4752c4] disabled:bg-white/[0.06] disabled:text-[#3a3a45] text-white'
                    }`}
                  >
                    {settingsSaving ? (
                      <span className="flex items-center justify-center gap-2">
                        <i className="bx bx-loader-alt bx-spin" />
                        Сохранение...
                      </span>
                    ) : settingsSaved ? (
                      <span className="flex items-center justify-center gap-2">
                        <i className="bx bx-check" />
                        Сохранено
                      </span>
                    ) : 'Сохранить'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ─── BANS TAB ─── */}
          {activeTab === 'bans' && canManage && (
            <div className="flex flex-col h-full">
              <div className="px-4 pt-3 pb-2 shrink-0">
                <p className="text-xs text-[#4b5563] leading-relaxed">
                  Заблокированные не могут войти в группу даже по ссылке-приглашению
                </p>
              </div>

              {actionError && (
                <div className="mx-4 mb-2 px-3 py-2 bg-[#f23f43]/10 border border-[#f23f43]/20 rounded-xl text-xs text-[#f23f43] flex items-center gap-2">
                  <i className="bx bx-error-circle shrink-0" />
                  {actionError}
                </div>
              )}

              {bansLoading ? (
                <div className="flex-1 flex items-center justify-center">
                  <i className="bx bx-loader-alt bx-spin text-3xl text-[#5865f2]" />
                </div>
              ) : bannedUsers.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-16">
                  <div className="w-14 h-14 rounded-2xl bg-[#3ba55c]/10 flex items-center justify-center mb-4">
                    <i className="bx bx-shield-check text-3xl text-[#3ba55c]" />
                  </div>
                  <p className="text-sm text-white font-medium">Заблокированных нет</p>
                  <p className="text-xs text-[#4b5563] mt-1">Список блокировок пуст</p>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-1.5">
                  {bannedUsers.map(user => (
                    <div key={user.id} className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05]">
                      <div className="w-9 h-9 rounded-full bg-[#1e1e22] border border-white/10 flex items-center justify-center text-[#4b5563] font-semibold text-sm shrink-0">
                        {(user.username || '?').charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white font-medium truncate">{user.username}</p>
                        {user.banned_at && (
                          <p className="text-xs text-[#4b5563]">
                            {new Date(user.banned_at).toLocaleDateString('ru', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => handleUnban(user.id)}
                        disabled={unbanning === user.id}
                        className="px-3 py-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[#b9bbbe] rounded-lg text-xs transition-colors disabled:opacity-50 shrink-0"
                      >
                        {unbanning === user.id ? <i className="bx bx-loader-alt bx-spin" /> : 'Разблокировать'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
