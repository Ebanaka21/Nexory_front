import React, { useMemo, useState } from 'react';
import type { Friend } from '../../contexts/FriendsContext';

interface CreateDialogModalProps {
  friends: Friend[];
  onClose: () => void;
  initialMode?: CreateMode;
  onCreateDirect: (friend: Friend) => Promise<void> | void;
  onCreateGroup: (data: { name: string; description?: string; participantIds: number[] }) => Promise<void> | void;
}

type CreateMode = 'direct' | 'group';

function getFriendTitle(friend: Friend): string {
  return friend.custom_name || friend.display_name || friend.username;
}

export default function CreateDialogModal({
  friends,
  onClose,
  initialMode = 'direct',
  onCreateDirect,
  onCreateGroup,
}: CreateDialogModalProps) {
  const [mode, setMode] = useState<CreateMode>(initialMode);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<number[]>([]);
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const filteredFriends = useMemo(
    () =>
      friends.filter(friend =>
        friend.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
        friend.display_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        friend.custom_name?.toLowerCase().includes(searchQuery.toLowerCase())
      ),
    [friends, searchQuery]
  );

  const toggleGroupMember = (friendId: number) => {
    setSelectedGroupMemberIds(prev => {
      if (prev.includes(friendId)) {
        return prev.filter(id => id !== friendId);
      }
      return [...prev, friendId];
    });
  };

  const canSubmit =
    mode === 'direct'
      ? Boolean(selectedFriend)
      : groupName.trim().length >= 2 && selectedGroupMemberIds.length > 0;

  const handleCreate = async () => {
    if (submitting || !canSubmit) return;
    setErrorText(null);

    try {
      setSubmitting(true);

      if (mode === 'direct') {
        if (!selectedFriend) return;
        await onCreateDirect(selectedFriend);
        onClose();
        return;
      }

      await onCreateGroup({
        name: groupName.trim(),
        description: groupDescription.trim() || undefined,
        participantIds: selectedGroupMemberIds,
      });
      onClose();
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : 'Не удалось создать чат.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-[#0b0610] border border-[#2D2D2D] rounded-lg w-full max-w-md mx-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#2D2D2D]">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">{mode === 'direct' ? 'Создать диалог' : 'Создать группу'}</h2>
            <button
              onClick={onClose}
              className="text-[#b9bbbe] hover:text-white transition-colors"
            >
              <i className="bx bx-x text-2xl"></i>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              onClick={() => setMode('direct')}
              className={`px-3 py-2 rounded-lg text-sm transition-colors ${
                mode === 'direct'
                  ? 'bg-[#5865f2] text-white'
                  : 'bg-[#202225] text-[#b9bbbe] hover:text-white'
              }`}
            >
              Личный чат
            </button>
            <button
              onClick={() => setMode('group')}
              className={`px-3 py-2 rounded-lg text-sm transition-colors ${
                mode === 'group'
                  ? 'bg-[#5865f2] text-white'
                  : 'bg-[#202225] text-[#b9bbbe] hover:text-white'
              }`}
            >
              Группа
            </button>
          </div>
        </div>

        {mode === 'group' && (
          <div className="px-6 py-4 border-b border-[#2D2D2D] space-y-3">
            <input
              type="text"
              placeholder="Название группы"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full px-3 py-2 bg-[#202225] border border-[#40444b] rounded-lg text-white placeholder-[#b9bbbe] focus:outline-none focus:border-[#5865f2]"
              maxLength={80}
            />
            <textarea
              placeholder="Описание (необязательно)"
              value={groupDescription}
              onChange={(e) => setGroupDescription(e.target.value)}
              className="w-full px-3 py-2 bg-[#202225] border border-[#40444b] rounded-lg text-white placeholder-[#b9bbbe] focus:outline-none focus:border-[#5865f2] resize-none"
              rows={2}
              maxLength={180}
            />
          </div>
        )}

        <div className="px-6 py-4 border-b border-[#2D2D2D]">
          <div className="relative">
            <i className="bx bx-search absolute left-3 top-1/2 transform -translate-y-1/2 text-[#b9bbbe]"></i>
            <input
              type="text"
              placeholder="Поиск друзей..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#202225] border border-[#40444b] rounded-lg text-white placeholder-[#b9bbbe] focus:outline-none focus:border-[#5865f2]"
              autoFocus
            />
          </div>

          {mode === 'group' && (
            <p className="text-xs text-[#949ba4] mt-2">
              Выбрано участников: <span className="text-white">{selectedGroupMemberIds.length}</span>
            </p>
          )}
        </div>

        <div className="max-h-96 overflow-y-auto px-6 py-4">
          {filteredFriends.length > 0 ? (
            <div className="space-y-2">
              {filteredFriends.map((friend) => {
                const isSelected = mode === 'direct'
                  ? selectedFriend?.id === friend.id
                  : selectedGroupMemberIds.includes(friend.id);

                return (
                  <div
                    key={friend.id}
                    onClick={() => {
                      if (mode === 'direct') {
                        setSelectedFriend(friend);
                      } else {
                        toggleGroupMember(friend.id);
                      }
                    }}
                    className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#5865f2] border border-[#5865f2]'
                        : 'bg-[#202225] hover:bg-[#2f3136] border border-transparent'
                    }`}
                  >
                    <div className="relative flex-shrink-0">
                      {friend.avatar ? (
                        <img
                          src={friend.avatar}
                          alt={friend.username}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-10 h-10 bg-[#7113cf] rounded-full flex items-center justify-center font-bold">
                          {getFriendTitle(friend).charAt(0).toUpperCase()}
                        </div>
                      )}
                      {friend.status === 'online' && (
                        <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-[#43b581] rounded-full border-2 border-[#0b0610]"></div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold truncate">{getFriendTitle(friend)}</h3>
                      <p className="text-sm text-[#b9bbbe] truncate">@{friend.username}</p>
                    </div>

                    {isSelected && <i className="bx bx-check text-2xl text-white"></i>}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8">
              <i className="bx bx-user-x text-5xl text-[#b9bbbe] mb-4"></i>
              <p className="text-[#b9bbbe]">
                {searchQuery ? 'Друзья не найдены' : 'У вас пока нет друзей'}
              </p>
              <p className="text-sm text-[#72767d] mt-2">
                Добавьте друзей, чтобы начать общение
              </p>
            </div>
          )}
        </div>

        {errorText && (
          <div className="px-6 pb-3 text-sm text-[#f23f43]">
            {errorText}
          </div>
        )}

        <div className="px-6 py-4 border-t border-[#2D2D2D] flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-[#4f545c] hover:bg-[#5d6269] text-white rounded-lg transition-colors"
          >
            Отмена
          </button>
          <button
            onClick={handleCreate}
            disabled={submitting || !canSubmit}
            className="flex-1 px-4 py-2 bg-[#5865f2] hover:bg-[#4752c4] disabled:bg-[#4f545c] disabled:cursor-not-allowed text-white rounded-lg transition-colors"
          >
            {submitting ? 'Создание...' : mode === 'direct' ? 'Открыть чат' : 'Создать группу'}
          </button>
        </div>
      </div>
    </div>
  );
}
