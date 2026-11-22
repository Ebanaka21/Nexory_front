import type { ChangeEvent, MutableRefObject, RefObject } from 'react';
import type { Conversation } from '../../../api/conversations';
import type { Friend } from '../../../contexts/FriendsContext';
import { avatarGradient, avatarColorFor } from '../../../utils/avatarColor';
import { displayNameFromUser } from '../messageDialog.helpers';
import type { GroupRole, UserProfileLite } from '../messageDialog.types';

type InfoTabId = 'media' | 'files' | 'links' | 'voice' | 'shared' | 'members';

interface InfoTabItem {
  id: InfoTabId;
  label: string;
}

interface MediaCollectionItem {
  id: string;
  url: string;
  kind: 'image' | 'video';
  created_at: string;
}

interface FileCollectionItem {
  id: string;
  url: string;
  name: string;
  created_at: string;
}

interface LinkCollectionItem {
  id: string;
  url: string;
  created_at: string;
}

interface VoiceCollectionItem {
  id: string;
  url: string;
  duration?: number;
  created_at: string;
}

interface InfoCollections {
  media: MediaCollectionItem[];
  files: FileCollectionItem[];
  links: LinkCollectionItem[];
  voice: VoiceCollectionItem[];
  mediaImages: string[];
}

interface DialogInfoPanelProps {
  show: boolean;
  visible: boolean;
  conversation: Conversation | null;
  displayName: string;
  presenceText: string;
  directPeer: UserProfileLite | null;
  localParticipantCount: number;
  isConversationMuted: boolean | undefined;
  isConversationPinned: boolean | undefined;
  isConversationArchived: boolean | undefined;
  canManageParticipants: boolean;
  canManageParticipantRoles: boolean;
  isGroupOwner: boolean;
  groupAvatarUploading: boolean;
  groupAvatarInputRef: RefObject<HTMLInputElement | null>;
  infoActionsMenuRef: RefObject<HTMLDivElement | null>;
  showInfoActionsMenu: boolean;
  infoActionsMenuClosing: boolean;
  onClose: () => void;
  onOpenGroupSettings: () => void;
  onToggleInfoActionsMenu: () => void;
  onCloseInfoActionsMenu: () => void;
  onToggleMute: () => void;
  onTogglePin: () => void;
  onToggleArchive: () => void;
  onGroupAvatarChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onSetInfoTab: (tab: InfoTabId) => void;
  onLeaveGroup: () => void;
  leavingGroup: boolean;
  leaveGroupError: string | null;
  sharedGroups: Conversation[];
  tabContainerRef: RefObject<HTMLDivElement | null>;
  tabRefs: MutableRefObject<(HTMLButtonElement | null)[]>;
  tabIndicator: { left: number; width: number };
  infoTabs: InfoTabItem[];
  infoTab: InfoTabId;
  infoLoading: boolean;
  infoCollections: InfoCollections;
  onOpenMedia: (url: string, allImages: string[]) => void;
  participantProfiles: UserProfileLite[];
  getPresenceLabel: (status?: string, lastSeenAt?: string) => string;
  getMemberRole: (userId: number) => GroupRole;
  currentUserId: number;
  roleUpdatingUserId: number | null;
  memberActionError: string | null;
  onParticipantRoleUpdate: (userId: number, role: 'admin' | 'moderator' | 'member') => void;
  onParticipantRemove: (userId: number) => void;
  showInvitePanel: boolean;
  invitePanelVisible: boolean;
  onOpenInvitePanel: () => void;
  onCloseInvitePanel: () => void;
  inviteSearch: string;
  onInviteSearchChange: (value: string) => void;
  filteredInviteCandidates: Friend[];
  inviteCandidatesCount: number;
  inviteSelectedIds: number[];
  onToggleInviteSelection: (userId: number) => void;
  inviting: boolean;
  inviteError: string | null;
  onInviteSubmit: () => void;
  friendDisplayName: (user: Friend) => string;
  friendPresenceText: (user: Friend) => string;
}

export function DialogInfoPanel({
  show,
  visible,
  conversation,
  displayName,
  presenceText,
  directPeer,
  localParticipantCount,
  isConversationMuted,
  isConversationPinned,
  isConversationArchived,
  canManageParticipants,
  canManageParticipantRoles,
  isGroupOwner,
  groupAvatarUploading,
  groupAvatarInputRef,
  infoActionsMenuRef,
  showInfoActionsMenu,
  infoActionsMenuClosing,
  onClose,
  onOpenGroupSettings,
  onToggleInfoActionsMenu,
  onCloseInfoActionsMenu,
  onToggleMute,
  onTogglePin,
  onToggleArchive,
  onGroupAvatarChange,
  onSetInfoTab,
  onLeaveGroup,
  leavingGroup,
  leaveGroupError,
  sharedGroups,
  tabContainerRef,
  tabRefs,
  tabIndicator,
  infoTabs,
  infoTab,
  infoLoading,
  infoCollections,
  onOpenMedia,
  participantProfiles,
  getPresenceLabel,
  getMemberRole,
  currentUserId,
  roleUpdatingUserId,
  memberActionError,
  onParticipantRoleUpdate,
  onParticipantRemove,
  showInvitePanel,
  invitePanelVisible,
  onOpenInvitePanel,
  onCloseInvitePanel,
  inviteSearch,
  onInviteSearchChange,
  filteredInviteCandidates,
  inviteCandidatesCount,
  inviteSelectedIds,
  onToggleInviteSelection,
  inviting,
  inviteError,
  onInviteSubmit,
  friendDisplayName,
  friendPresenceText,
}: DialogInfoPanelProps) {
  if (!show) {
    return null;
  }

  const bannerName = conversation?.type === 'group' ? (conversation.name || displayName) : displayName;
  const [primaryOrbColor, secondaryOrbColor] = avatarColorFor(bannerName);

  return (
    <div
      className={`absolute inset-0 z-30 transition-colors duration-200 ${visible ? 'bg-black/45 md:bg-black/20' : 'bg-black/0 pointer-events-none'}`}
      onClick={onClose}
    >
      <div
        className={`absolute right-0 top-0 h-full w-full sm:w-[360px] md:w-[390px] bg-[#111111] border-l border-white/10 shadow-2xl flex flex-col overflow-hidden transform-gpu transition-all duration-200 ease-out ${
          visible ? 'translate-x-0 opacity-100' : 'translate-x-8 opacity-0 pointer-events-none'
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="h-[74px] px-5 border-b border-white/10 bg-[#111111] flex items-center justify-between">
          <h3 className="text-white text-lg font-bold">
            {conversation?.type === 'group' ? 'Информация о группе' : 'Информация'}
          </h3>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full border border-transparent hover:border-white/10 hover:bg-white/10 text-[#b9bbbe] hover:text-white transition-colors flex items-center justify-center"
          >
            <i className="bx bx-x text-2xl" />
          </button>
        </div>

        <div className="border-b border-white/10">
          <div className="relative h-[120px]">
            <div className="absolute inset-0 overflow-hidden rounded-none">
              <div className="absolute inset-0 bg-[#0d0d10]" />
              <div
                className="absolute -top-16 -left-16 w-72 h-72 rounded-full pointer-events-none orb-float-1"
                style={{ background: `${primaryOrbColor}55`, filter: 'blur(80px)' }}
              />
              <div
                className="absolute -top-10 right-4 w-52 h-52 rounded-full pointer-events-none orb-float-2"
                style={{ background: `${secondaryOrbColor}45`, filter: 'blur(70px)' }}
              />
              <div
                className="absolute bottom-0 inset-x-0 h-full pointer-events-none"
                style={{
                  background: 'linear-gradient(to top, rgba(17,17,17,1) 0%, rgba(17,17,17,0.88) 18%, rgba(17,17,17,0.65) 36%, rgba(17,17,17,0.35) 56%, rgba(17,17,17,0.1) 76%, rgba(17,17,17,0) 100%)',
                }}
              />
            </div>

            <div className="absolute top-2.5 right-3 flex items-center gap-1 z-10" ref={infoActionsMenuRef}>
              {conversation?.type === 'group' && canManageParticipants && (
                <button
                  onClick={onOpenGroupSettings}
                  className="w-8 h-8 rounded-full bg-black/25 hover:bg-white/15 backdrop-blur-sm text-white/60 hover:text-white transition-colors flex items-center justify-center"
                  title="Настройки группы"
                >
                  <i className="bx bx-cog text-lg" />
                </button>
              )}

              <button
                onClick={onToggleInfoActionsMenu}
                className={`w-8 h-8 rounded-full backdrop-blur-sm flex items-center justify-center transition-all duration-200 ${
                  showInfoActionsMenu
                    ? 'bg-[#161618] text-white rounded-b-none border border-b-0 border-white/10 shadow-2xl'
                    : 'bg-black/25 hover:bg-white/15 text-white/60 hover:text-white'
                }`}
                title="Действия"
              >
                <i className="bx bx-dots-vertical-rounded text-xl" />
              </button>

              {(showInfoActionsMenu || infoActionsMenuClosing) && (
                <div className={`absolute right-0 top-full w-56 bg-[#161618] border border-white/10 rounded-2xl rounded-tr-none shadow-2xl py-2 z-50 ${infoActionsMenuClosing ? 'menu-close' : 'menu-open'}`}>
                  <button
                    onClick={() => {
                      onToggleMute();
                      onCloseInfoActionsMenu();
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3 transition-colors active:scale-95"
                  >
                    <i key={String(isConversationMuted)} className={`bx ${isConversationMuted ? 'bx-bell' : 'bx-bell-off'} icon-swap-in`} />
                    {isConversationMuted ? 'Включить уведомления' : 'Отключить уведомления'}
                  </button>

                  <button
                    onClick={() => {
                      onTogglePin();
                      onCloseInfoActionsMenu();
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3 transition-colors active:scale-95"
                  >
                    <i key={String(isConversationPinned)} className="bx bx-pin icon-swap-in" />
                    {isConversationPinned ? 'Открепить чат' : 'Закрепить чат'}
                  </button>

                  <button
                    onClick={() => {
                      onToggleArchive();
                      onCloseInfoActionsMenu();
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#dbdee1] hover:bg-white/5 flex items-center gap-3 transition-colors active:scale-95"
                  >
                    <i key={String(isConversationArchived)} className={`bx ${isConversationArchived ? 'bx-archive-out' : 'bx-archive-in'} icon-swap-in`} />
                    {isConversationArchived ? 'Вернуть из архива' : 'В архив'}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center -mt-12 px-5 pb-1">
            <div className="relative">
              {conversation?.type === 'group' && canManageParticipants && (
                <input
                  ref={groupAvatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={onGroupAvatarChange}
                />
              )}

              <div
                className={`w-[72px] h-[72px] rounded-full ring-[3px] ring-[#111111] shadow-2xl overflow-hidden flex items-center justify-center text-white text-2xl font-bold shrink-0 ${conversation?.type === 'group' && canManageParticipants ? 'cursor-pointer' : ''}`}
                style={
                  !(conversation?.avatar || (conversation?.type !== 'group' && directPeer?.avatar))
                    ? { background: avatarGradient(displayName) }
                    : undefined
                }
                onClick={conversation?.type === 'group' && canManageParticipants ? () => groupAvatarInputRef.current?.click() : undefined}
              >
                {(conversation?.avatar || (conversation?.type !== 'group' && directPeer?.avatar)) ? (
                  <img src={conversation?.avatar || directPeer?.avatar} alt="" className="w-full h-full object-cover" />
                ) : (
                  displayName.charAt(0).toUpperCase()
                )}

                {conversation?.type === 'group' && canManageParticipants && (
                  <div className="absolute inset-0 rounded-full bg-black/50 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center">
                    {groupAvatarUploading
                      ? <i className="bx bx-loader-alt bx-spin text-white text-xl" />
                      : <i className="bx bx-camera text-white text-xl" />
                    }
                  </div>
                )}
              </div>

              {directPeer?.status === 'online' && (
                <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#3ba55c] border-[3px] border-[#111111]" />
              )}
            </div>

            <div className="mt-2.5 text-center w-full">
              <p className="text-white font-bold text-[17px] truncate flex items-center justify-center gap-1.5">
                {displayName}
                {isConversationMuted && <i className="bx bx-bell-off text-sm text-[#8b9097]" />}
                {isConversationPinned && <i className="bx bx-pin text-sm text-[#8b9097]" />}
              </p>
              <p className="text-[13px] text-[#8f96a0] mt-0.5">{presenceText}</p>

              {conversation?.type === 'group' && conversation.description && (
                <p className="text-xs text-[#6b7280] mt-2 leading-relaxed line-clamp-2">
                  {conversation.description}
                </p>
              )}

              {conversation?.type === 'group' && (
                <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10">
                  <i className="bx bx-group text-[11px] text-[#6b7280]" />
                  <span className="text-[11px] text-[#6b7280]">{localParticipantCount} участников</span>
                </div>
              )}
            </div>
          </div>

          <div className="px-4 pt-3 pb-4 flex gap-2">
            <button
              onClick={onToggleMute}
              className={`flex-1 flex flex-col items-center gap-1.5 py-3 rounded-xl border transition-all duration-200 active:scale-[0.93] ${
                isConversationMuted
                  ? 'bg-white/[0.04] border-white/[0.08] text-[#8b9097] hover:bg-white/[0.08]'
                  : 'bg-[#5865f2]/10 border-[#5865f2]/20 text-[#818cf8] hover:bg-[#5865f2]/15'
              }`}
            >
              <i key={String(isConversationMuted)} className={`bx ${isConversationMuted ? 'bx-bell-off' : 'bx-bell'} text-[18px] icon-swap-in`} />
              <span className="text-[10px] font-medium leading-none transition-all duration-200">
                {isConversationMuted ? 'Без звука' : 'Звук'}
              </span>
            </button>

            <button
              onClick={onTogglePin}
              className={`flex-1 flex flex-col items-center gap-1.5 py-3 rounded-xl border transition-all duration-200 active:scale-[0.93] ${
                isConversationPinned
                  ? 'bg-[#7453D1]/15 border-[#7453D1]/25 text-[#a78bfa] hover:bg-[#7453D1]/20'
                  : 'bg-white/[0.04] border-white/[0.08] text-[#8b9097] hover:bg-white/[0.08]'
              }`}
            >
              <i key={String(isConversationPinned)} className="bx bx-pin text-[18px] icon-swap-in" />
              <span className="text-[10px] font-medium leading-none transition-all duration-200">
                {isConversationPinned ? 'Закреплён' : 'Закрепить'}
              </span>
            </button>

            <button
              onClick={onToggleArchive}
              className={`flex-1 flex flex-col items-center gap-1.5 py-3 rounded-xl border transition-all duration-200 active:scale-[0.93] ${
                isConversationArchived
                  ? 'bg-[#faa61a]/10 border-[#faa61a]/20 text-[#fbbf24] hover:bg-[#faa61a]/15'
                  : 'bg-white/[0.04] border-white/[0.08] text-[#8b9097] hover:bg-white/[0.08]'
              }`}
            >
              <i key={String(isConversationArchived)} className={`bx ${isConversationArchived ? 'bx-archive-out' : 'bx-archive-in'} text-[18px] icon-swap-in`} />
              <span className="text-[10px] font-medium leading-none transition-all duration-200">
                {isConversationArchived ? 'Из архива' : 'Архив'}
              </span>
            </button>

            {conversation?.type === 'group' && (
              <button
                onClick={() => onSetInfoTab('members')}
                className="flex-1 flex flex-col items-center gap-1.5 py-3 rounded-xl border bg-white/[0.04] border-white/[0.08] text-[#8b9097] hover:bg-white/[0.08] transition-colors"
              >
                <i className="bx bx-group text-[18px]" />
                <span className="text-[10px] font-medium leading-none">Состав</span>
              </button>
            )}
          </div>

          {conversation?.type === 'group' && (
            <div className="px-4 pb-4">
              <button
                onClick={onLeaveGroup}
                disabled={leavingGroup || isGroupOwner}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#7b303e]/55 bg-transparent text-[#f2c3cb] hover:bg-[#4a2530]/55 hover:border-[#9a3e4f]/60 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:border-[#7b303e]/55 transition-colors"
              >
                <span className="text-sm font-medium">
                  {isGroupOwner ? 'Владелец не может выйти' : leavingGroup ? 'Выходим...' : 'Покинуть группу'}
                </span>
                <i className={`bx ${leavingGroup ? 'bx-loader-alt bx-spin' : 'bx-log-out-circle -scale-x-100'} text-base text-[#ff9db1]`} />
              </button>
              {leaveGroupError && <p className="mt-1.5 text-[11px] text-[#f38b8d] px-1">{leaveGroupError}</p>}
            </div>
          )}

          {conversation?.type === 'direct' && (
            <div className="px-4 pb-4">
              <button
                onClick={() => onSetInfoTab('shared')}
                className="text-left text-xs text-[#8f96a0] hover:text-[#c5cad1] transition-colors flex items-center gap-1.5"
              >
                <i className="bx bx-group text-sm" />
                Вы вместе в {sharedGroups.length} общих группах
              </button>
            </div>
          )}
        </div>

        <div className="px-2 pt-2 border-b border-white/10 bg-[#111111]">
          <div ref={tabContainerRef} className="relative flex items-center gap-1 overflow-x-auto custom-scrollbar pb-2">
            {tabIndicator.width > 0 && (
              <div
                className="absolute top-0 h-[30px] rounded-xl bg-[#7453D1] pointer-events-none"
                style={{
                  left: tabIndicator.left,
                  width: tabIndicator.width,
                  transition: 'left 0.22s cubic-bezier(0.4,0,0.2,1), width 0.22s cubic-bezier(0.4,0,0.2,1)',
                }}
              />
            )}

            {infoTabs.map((tab, index) => (
              <button
                key={tab.id}
                ref={(element) => {
                  tabRefs.current[index] = element;
                }}
                onClick={() => onSetInfoTab(tab.id)}
                className={`relative z-10 px-3 py-1.5 rounded-xl text-xs whitespace-nowrap transition-colors duration-150 ${
                  infoTab === tab.id ? 'text-white' : 'text-[#9aa0a8] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div key={infoTab} className="flex-1 overflow-y-auto p-4 custom-scrollbar info-panel-animated-gradient tab-content-in">
          {infoLoading ? (
            <div className="text-center py-12 text-[#8f96a0]">Загрузка...</div>
          ) : infoTab === 'media' ? (
            infoCollections.media.length > 0 ? (
              <div className="grid grid-cols-3 gap-2.5">
                {infoCollections.media.map((item) => (
                  <div key={item.id} className="relative rounded-xl overflow-hidden bg-black/30 border border-white/10">
                    {item.kind === 'image' ? (
                      <img
                        src={item.url}
                        alt=""
                        className="w-full h-24 object-cover cursor-pointer hover:brightness-90 transition"
                        onClick={() => onOpenMedia(item.url, infoCollections.mediaImages)}
                      />
                    ) : (
                      <video
                        src={item.url}
                        controls
                        preload="metadata"
                        className="w-full h-24 object-cover"
                      />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-[#8f96a0]">Пока нет медиа</div>
            )
          ) : infoTab === 'files' ? (
            infoCollections.files.length > 0 ? (
              <div className="space-y-2.5">
                {infoCollections.files.map((file) => (
                  <a
                    key={file.id}
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
                  >
                    <i className="bx bx-file text-[#9aa0a8]" />
                    <span className="text-sm text-[#d7dbe1] truncate">{file.name}</span>
                  </a>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-[#8f96a0]">Пока нет файлов</div>
            )
          ) : infoTab === 'links' ? (
            infoCollections.links.length > 0 ? (
              <div className="space-y-2.5">
                {infoCollections.links.map((link) => (
                  <a
                    key={link.id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
                  >
                    <p className="text-sm text-[#8aa0ff] truncate">{link.url}</p>
                  </a>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-[#8f96a0]">Пока нет ссылок</div>
            )
          ) : infoTab === 'voice' ? (
            infoCollections.voice.length > 0 ? (
              <div className="space-y-2.5">
                {infoCollections.voice.map((item) => (
                  <div key={item.id} className="p-3 rounded-xl bg-white/5 border border-white/10">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-[#9aa0a8]">Голосовое сообщение</span>
                      {item.duration ? <span className="text-xs text-[#9aa0a8]">{item.duration} сек</span> : null}
                    </div>
                    <audio controls src={item.url} preload="metadata" className="w-full h-8" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-[#8f96a0]">Пока нет голосовых</div>
            )
          ) : infoTab === 'shared' ? (
            sharedGroups.length > 0 ? (
              <div className="space-y-2.5">
                {sharedGroups.map((group) => (
                  <div key={group.id} className="p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
                    <p className="text-sm text-white font-medium truncate">{group.name || `Группа #${group.id}`}</p>
                    <p className="text-xs text-[#8f96a0] mt-1">{group.participant_count || group.participants.length} участников</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-[#8f96a0]">Общих групп пока нет</div>
            )
          ) : (
            participantProfiles.length > 0 ? (
              <div className="space-y-2.5">
                {participantProfiles.map((member) => {
                  const role = getMemberRole(member.id);
                  const isSelf = member.id === currentUserId;
                  const canPromote = canManageParticipantRoles && !isSelf && role === 'member';
                  const canDemote = canManageParticipantRoles && !isSelf && role === 'admin';
                  const canRemove = canManageParticipants && !isSelf && role !== 'owner' && (isGroupOwner || role === 'member');
                  const roleLabel = role === 'owner' ? 'Owner' : role === 'admin' ? 'Admin' : 'Member';
                  const roleBadgeClass = role === 'owner'
                    ? 'bg-[#5b3f93]/35 text-[#d7c2ff] border-[#7351bd]/35'
                    : role === 'admin'
                      ? 'bg-[#385590]/30 text-[#b9d6ff] border-[#4c70b5]/35'
                      : 'bg-white/5 text-[#aeb4be] border-white/10';
                  const isUpdating = roleUpdatingUserId === member.id;

                  return (
                    <div key={member.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
                      {member.avatar ? (
                        <img src={member.avatar} alt="" className="w-9 h-9 rounded-full object-cover" />
                      ) : (
                        <div
                          className="w-9 h-9 rounded-full flex items-center justify-center text-white font-semibold text-sm shrink-0"
                          style={{ background: avatarGradient(member.username || displayNameFromUser(member)) }}
                        >
                          {displayNameFromUser(member).charAt(0).toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-white truncate">{displayNameFromUser(member)}</p>
                        <p className="text-xs text-[#8f96a0] truncate">
                          {getPresenceLabel(member.status, member.last_seen_at)}
                        </p>
                      </div>

                      <div className="shrink-0 flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-lg border text-[10px] leading-4 font-medium ${roleBadgeClass}`}>
                          {roleLabel}
                        </span>

                        {(canPromote || canDemote || canRemove) ? (
                          <div className="flex items-center gap-1">
                            {canPromote ? (
                              <button
                                type="button"
                                onClick={() => onParticipantRoleUpdate(member.id, 'admin')}
                                disabled={isUpdating}
                                className="w-7 h-7 rounded-lg border border-[#3f5f98]/45 text-[#b9d6ff] hover:bg-[#3f5f98]/20 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                                title="Promote to admin"
                              >
                                {isUpdating ? <i className="bx bx-loader-alt bx-spin text-sm" /> : <i className="bx bx-shield-plus text-base" />}
                              </button>
                            ) : null}

                            {canDemote ? (
                              <button
                                type="button"
                                onClick={() => onParticipantRoleUpdate(member.id, 'member')}
                                disabled={isUpdating}
                                className="w-7 h-7 rounded-lg border border-[#7f7f87]/40 text-[#c8ccd3] hover:bg-white/10 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                                title="Revoke admin role"
                              >
                                {isUpdating ? <i className="bx bx-loader-alt bx-spin text-sm" /> : <i className="bx bx-shield-minus text-base" />}
                              </button>
                            ) : null}

                            {canRemove ? (
                              <button
                                type="button"
                                onClick={() => onParticipantRemove(member.id)}
                                disabled={isUpdating}
                                className="w-7 h-7 rounded-lg border border-[#7b303e]/55 text-[#ff9db1] hover:bg-[#4a2530]/55 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                                title="Remove participant"
                              >
                                {isUpdating ? <i className="bx bx-loader-alt bx-spin text-sm" /> : <i className="bx bx-user-x text-base" />}
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}

                {memberActionError ? (
                  <p className="text-xs text-[#f38b8d] pt-1">{memberActionError}</p>
                ) : null}
              </div>
            ) : (
              <div className="text-center py-12 text-[#8f96a0]">Не удалось загрузить участников</div>
            )
          )}
        </div>

        {conversation?.type === 'group' && canManageParticipants && (
          <div className="px-4 py-3 border-t border-white/10 bg-[#111111]">
            <button
              onClick={onOpenInvitePanel}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#7453D1] hover:bg-[#4752c4] text-white transition shadow-lg shadow-[#7453D1]/25"
            >
              <i className="bx bx-user-plus text-lg" />
              <span className="text-sm font-medium">Пригласить участника</span>
            </button>
          </div>
        )}

        {showInvitePanel && (
          <div
            className={`absolute inset-0 z-40 bg-[#111111] flex flex-col transform-gpu transition-all duration-200 ease-out ${
              invitePanelVisible ? 'translate-x-0 opacity-100' : 'translate-x-7 opacity-0 pointer-events-none'
            }`}
          >
            <div className="h-[72px] px-4 border-b border-white/10 flex items-center gap-2">
              <button
                onClick={onCloseInvitePanel}
                className="w-9 h-9 rounded-full hover:bg-white/10 text-[#b9bbbe] hover:text-white transition-colors flex items-center justify-center"
                title="Назад"
              >
                <i className="bx bx-arrow-back text-2xl" />
              </button>
              <div className="min-w-0">
                <p className="text-white text-lg font-semibold truncate">Добавить участников</p>
                <p className="text-xs text-[#8f96a0] truncate">Выберите друзей для приглашения</p>
              </div>
            </div>

            <div className="px-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#171922] border border-white/10">
                <i className="bx bx-search text-[#8f96a0]" />
                <input
                  value={inviteSearch}
                  onChange={(event) => onInviteSearchChange(event.target.value)}
                  placeholder="Добавить людей..."
                  className="w-full bg-transparent text-sm text-white placeholder-[#717781] outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar px-3 py-2 space-y-1">
              {filteredInviteCandidates.length > 0 ? (
                filteredInviteCandidates.map((user) => {
                  const selected = inviteSelectedIds.includes(user.id);

                  return (
                    <button
                      key={user.id}
                      onClick={() => onToggleInviteSelection(user.id)}
                      disabled={inviting}
                      className={`w-full text-left p-2.5 rounded-xl border transition-colors flex items-center gap-3 ${
                        selected
                          ? 'bg-[#5865f2]/15 border-[#5865f2]/40'
                          : 'bg-white/[0.02] border-white/5 hover:bg-white/5 hover:border-white/10'
                      }`}
                    >
                      <div className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                        selected ? 'border-[#7b86ff] bg-[#5865f2]/35 text-white' : 'border-[#6b7078]'
                      }`}>
                        {selected ? <i className="bx bx-check text-sm" /> : null}
                      </div>

                      {user.avatar ? (
                        <img src={user.avatar} alt="" className="w-10 h-10 rounded-full object-cover" />
                      ) : (
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold"
                          style={{ background: avatarGradient(friendDisplayName(user)) }}
                        >
                          {friendDisplayName(user).charAt(0).toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0">
                        <p className="text-sm text-white truncate">{friendDisplayName(user)}</p>
                        <p className="text-xs text-[#8f96a0] truncate">{friendPresenceText(user)}</p>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="py-14 text-center text-[#8f96a0] text-sm">
                  {inviteCandidatesCount === 0
                    ? 'Все ваши друзья уже в группе'
                    : 'Никого не найдено по запросу'}
                </div>
              )}
            </div>

            <div className="px-4 py-3 border-t border-white/10 bg-[#111111]">
              {inviteError ? <p className="text-xs text-[#f38b8d] mb-2">{inviteError}</p> : null}
              <button
                onClick={onInviteSubmit}
                disabled={inviting || inviteSelectedIds.length === 0}
                className="w-full px-3 py-2.5 rounded-xl bg-[#7453D1] hover:bg-[#4752c4] disabled:bg-[#3e414a] disabled:text-[#80848c] text-white text-sm font-medium transition-colors"
              >
                {inviting ? 'Добавляем...' : `Пригласить (${inviteSelectedIds.length})`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
