import { useState, useEffect, useRef, useCallback } from 'react';
import api from '../../api/axios';
import { useFriends } from '../../contexts/FriendsContext';

interface User {
  id: number;
  username: string;
  display_name: string;
  status: string;
  friendship_status: 'none' | 'pending' | 'accepted' | 'declined';
}

interface AddFriendModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFriendAdded?: () => void;
}

export default function AddFriendModal({ isOpen, onClose, onFriendAdded }: AddFriendModalProps) {
  const { sendRequest } = useFriends();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isSending, setIsSending] = useState<number | null>(null);
  const [showDropdown, setShowDropdown] = useState(true);
  const searchTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setSearchResults([]);
      setShowDropdown(true);
    }
  }, [isOpen]);

  const debouncedSearch = useCallback((query: string) => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(async () => {
      if (query.trim()) {
        try {
          const response = await api.get('/friends/search', { params: { query: query.trim() } });
          console.log('Search response:', response);
          if (response.data.success && Array.isArray(response.data.users)) {
            console.log('AddFriendModal: Search results:', response.data.users);
            setSearchResults(response.data.users);
            setShowDropdown(true);
          } else {
            console.warn('Invalid search response format:', response.data);
            setSearchResults([]);
            setShowDropdown(true);
          }
        } catch (error) {
          console.error('Search error:', error);
          console.error('Error response:', (error as { response?: unknown }).response);
        }
      } else {
        setSearchResults([]);
        setShowDropdown(true);
      }
    }, 300);
  }, []);

  useEffect(() => {
    debouncedSearch(searchQuery);
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery, debouncedSearch]);

  const handleSelectUser = (user: User) => {
    console.log('AddFriendModal: User selected from dropdown:', user.username);
    setSearchQuery(user.username);
    setShowDropdown(false); // Скрываем dropdown после выбора
  };

  const handleSendRequest = async () => {
    console.log('AddFriendModal: handleSendRequest called with query:', searchQuery);
    if (!searchQuery.trim()) return;

    // Ищем пользователя в результатах поиска
    const user = searchResults.find(u => u.username === searchQuery);
    if (!user) {
      // Если пользователь не найден в результатах, отправляем запрос напрямую
      console.log('AddFriendModal: User not found in search results, sending direct request');
      setIsSending(-1); // Используем -1 для индикации отправки
      try {
        await sendRequest(searchQuery);
        console.log('AddFriendModal: Direct request sent successfully');
        alert('Запрос в друзья отправлен!');
        onFriendAdded?.();
        onClose(); // Закрываем модальное окно
      } catch (error) {
        console.error('AddFriendModal: Direct send request error:', error);
        alert((error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Ошибка при отправке запроса');
      } finally {
        console.log('AddFriendModal: Setting isSending to null for direct request');
        setIsSending(null);
      }
      return;
    }

    setIsSending(user.id);
    try {
      console.log('AddFriendModal: Sending request to user:', user.username);
      await sendRequest(searchQuery);
      console.log('AddFriendModal: Request sent successfully');
      setSearchResults(prev =>
        prev.map(u =>
          u.username === searchQuery
            ? { ...u, friendship_status: 'pending' }
            : u
        )
      );
      onFriendAdded?.();
      console.log('AddFriendModal: Calling onClose');
      onClose(); // ✅ Закрываем модалку после успешной отправки
    } catch (error) {
      console.error('AddFriendModal: Send request error:', error);
      const errorMessage = (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Ошибка при отправке запроса';
      alert(errorMessage);
      // Закрываем модалку даже при ошибке, чтобы можно было попробовать снова
      onClose();
    } finally {
      console.log('AddFriendModal: Setting isSending to null');
      setIsSending(null);
    }
  };

  const getActionButton = () => {
    const user = searchResults.find(u => u.username === searchQuery);
    console.log('AddFriendModal: getActionButton - searchQuery:', searchQuery, 'user found:', !!user, 'isSending:', isSending);

    if (user) {
      switch (user.friendship_status) {
        case 'accepted':
          return <span className="text-green-400 text-sm">В друзьях</span>;
        case 'pending':
          return <span className="text-yellow-400 text-sm">Запрос отправлен</span>;
        case 'declined':
          // ✅ Разрешаем повторно отправить заявку после отклонения
          return (
            <button
              onClick={handleSendRequest}
              disabled={isSending === user.id}
              className="px-3 py-1 bg-orange-600 hover:bg-orange-700 text-white text-sm rounded-lg transition-colors disabled:opacity-50"
            >
              {isSending === user.id ? 'Отправка...' : 'Повторить'}
            </button>
          );
        default:
          return (
            <button
              onClick={handleSendRequest}
              disabled={isSending === user.id}
              className="px-3 py-1 bg-[#5865f2] hover:bg-[#4752c4] text-white text-sm rounded-lg transition-colors disabled:opacity-50"
            >
              {isSending === user.id ? 'Отправка...' : 'Добавить'}
            </button>
          );
      }
    } else if (searchQuery.trim()) {
      // Если пользователь не найден в результатах, но есть текст в поле
      return (
        <button
          onClick={handleSendRequest}
          disabled={isSending === -1}
          className="px-3 py-1 bg-[#5865f2] hover:bg-[#4752c4] text-white text-sm rounded-lg transition-colors disabled:opacity-50"
        >
          {isSending === -1 ? 'Отправка...' : 'Добавить'}
        </button>
      );
    }

    return null;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60">
      <div className="bg-[#0b0b0c] border border-[#2D2D2D] rounded-lg p-6 w-full max-w-md mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Добавить в друзья</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/5 rounded-lg transition-colors"
          >
            <i className="bx bx-x text-2xl" />
          </button>
        </div>

        <div className="mb-4 relative">
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSendRequest()}
                placeholder="Введите username..."
                className="w-full px-3 py-2 bg-[#0e0e11] border border-[#2D2D2D] rounded-lg text-white placeholder-[#b9bbbe] focus:outline-none focus:border-[#5865f2]"
              />
              {showDropdown && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-[#0e0e11] border border-[#2D2D2D] rounded-lg max-h-48 overflow-y-auto z-10">
                  {searchResults.length > 0 ? (
                    searchResults.map((user) => (
                      <div
                        key={user.id}
                        onClick={() => handleSelectUser(user)}
                        className="flex items-center gap-3 p-3 hover:bg-[#2D2D2D] cursor-pointer"
                      >
                        <div className="w-8 h-8 bg-[#5865f2] rounded-full flex items-center justify-center font-bold text-sm text-white">
                          {user.username.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-medium text-sm">{user.username}</div>
                          <div className="text-xs text-[#b9bbbe]">
                            {user.display_name || user.username}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-3 text-center text-[#b9bbbe] text-sm">
                      {searchQuery.trim() ? 'Пользователи не найдены' : 'Начните вводить имя пользователя'}
                    </div>
                  )}
                </div>
              )}
            </div>
            {getActionButton()}
          </div>
        </div>
      </div>
    </div>
  );
}
