import React from 'react';
import { type Friend } from '../../contexts/FriendsContext';
import { avatarGradient } from '../../utils/avatarColor';

interface FavoritesBarProps {
  friends: Friend[];
  onSelectFriend: (friend: Friend) => void;
  selectedFriendId?: number | null;
}

export default function FavoritesBar({ friends, onSelectFriend, selectedFriendId }: FavoritesBarProps) {
  if (friends.length === 0) return null;

  return (
    <div className="w-20 h-full p-4 flex flex-col gap-3">
      <div className="flex flex-col gap-3 overflow-y-auto custom-scrollbar">
        {friends.map((friend) => (
          <button
            key={friend.id}
            onClick={() => onSelectFriend(friend)}
            className={`
              relative w-12 h-12 rounded-full flex-shrink-0 transition-all duration-200
              ${selectedFriendId === friend.id
                ? 'ring-2 ring-[#5865f2] scale-110'
                : 'hover:scale-110 hover:ring-2 hover:ring-white/20'
              }
            `}
            title={friend.display_name || friend.username}
          >
            {/* Avatar */}
            <div className="w-full h-full rounded-full flex items-center justify-center text-white font-bold text-lg shadow-lg overflow-hidden" style={{ background: avatarGradient(friend.display_name || friend.username) }}>
              {friend.avatar ? (
                <img
                  src={friend.avatar}
                  alt={friend.display_name || friend.username}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <span>{(friend.display_name || friend.username).charAt(0).toUpperCase()}</span>
              )}
            </div>

            {/* Online Status Indicator */}
            {friend.status === 'online' && (
              <div className="absolute bottom-0 right-0 w-4 h-4 bg-[#43b581] border-2 border-[#0b0610] rounded-full">
                <div className="w-full h-full rounded-full bg-[#43b581] animate-ping opacity-75" />
              </div>
            )}
            {friend.status === 'away' && (
              <div className="absolute bottom-0 right-0 w-4 h-4 bg-[#f59e0b] border-2 border-[#0b0610] rounded-full" />
            )}
          </button>
        ))}
      </div>

      {/* Add to Favorites Button - Opens global search */}
      <button
        onClick={() => {
          const event = new KeyboardEvent('keydown', {
            key: 'k',
            ctrlKey: true,
            bubbles: true
          });
          document.dispatchEvent(event);
        }}
        className="w-12 h-12 rounded-full bg-white/5 hover:bg-[#5865f2] text-[#b9bbbe] hover:text-white flex items-center justify-center transition-all duration-200 hover:scale-110 border border-dashed border-white/10 hover:border-[#5865f2] flex-shrink-0"
        title="Найти пользователя"
      >
        <i className="bx bx-plus text-2xl" />
      </button>
    </div>
  );
}
