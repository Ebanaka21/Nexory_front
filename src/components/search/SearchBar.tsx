// src/components/search/SearchBar.tsx
import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api/axios";

interface SearchResult {
  id: number;
  type: 'user' | 'server' | 'channel' | 'message';
  title: string;
  subtitle?: string;
  avatar?: string;
  url?: string;
}

interface SearchBarProps {
  placeholder?: string;
  className?: string;
  onClose?: () => void;
  isModal?: boolean;
}

export default function SearchBar({ 
  placeholder = "Поиск...", 
  className = "",
  onClose,
  isModal = false
}: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'users' | 'servers' | 'messages'>('all');
  
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  // Focus on mount (for modal)
  useEffect(() => {
    if (isModal) {
       setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isModal]);

  // --- ТВОЯ ЛОГИКА ПОИСКА (без изменений) ---
  const performSearch = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([]);
      return;
    }

    setLoading(true);
    try {
      const response = await api.get('/search', {
        params: { q: searchQuery, type: activeFilter }
      });
      
      const data = response.data;
      const searchResults: SearchResult[] = [];

      if (data.users) {
        data.users.forEach((user: any) => {
          searchResults.push({
            id: user.id, type: 'user',
            title: user.display_name || user.username,
            subtitle: `@${user.username}`,
            avatar: user.avatar, url: `/profile/${user.username}`
          });
        });
      }

      if (data.messages) {
        data.messages.forEach((message: any) => {
          searchResults.push({
            id: message.id, type: 'message',
            title: message.content?.substring(0, 50) + '...',
            subtitle: `от ${message.user?.username || 'Unknown'}`,
            url: `/dialogs?message=${message.id}`
          });
        });
      }

      setResults(searchResults);
    } catch (error) {
      console.error('Search error:', error);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [activeFilter]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (query.trim()) {
      debounceRef.current = setTimeout(() => performSearch(query), 300);
    } else {
      setResults([]);
    }

    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, performSearch]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowResults(false);
        if (isModal && onClose) onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isModal, onClose]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowResults(false);
        setQuery("");
        if (isModal && onClose) onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isModal, onClose]);

  const handleResultClick = (result: SearchResult) => {
    // Для пользователей открываем Dashboard с выбранным пользователем
    if (result.type === 'user') {
      navigate(`/?selectedUser=${result.subtitle?.replace('@', '') || ''}`);
      setShowResults(false);
      setQuery("");
      if (onClose) onClose();
    } else if (result.url) {
      // Для серверов, каналов, сообщений используем обычный URL
      navigate(result.url);
      setShowResults(false);
      setQuery("");
      if (onClose) onClose();
    }
  };

  const handleWriteMessage = async (e: React.MouseEvent, userId: number, username: string) => {
    e.stopPropagation();
    try {
      await api.post('/conversations', {
        type: 'direct',
        participant_ids: [userId]
      });

      navigate(`/dialogs?friend=${username}`);
      setShowResults(false);
      setQuery("");
      if (onClose) onClose();
    } catch (error) {
      console.error('Failed to create conversation:', error);
    }
  };

  const getResultIcon = (type: SearchResult['type']) => {
    switch (type) {
      case 'user': return 'bx-user';
      case 'server': return 'bx-planet'; // Planet is cooler for servers
      case 'channel': return 'bx-hash';
      case 'message': return 'bx-message-rounded-dots';
      default: return 'bx-search';
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className} group`}>
      
      {/* --- INPUT (Стеклянный стиль) --- */}
      <div className="relative z-20">
        <i className="bx bx-search absolute left-3.5 top-1/2 -translate-y-1/2 text-[#b9bbbe] text-xl group-focus-within:text-white transition-colors" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setShowResults(true)}
          placeholder={placeholder}
          className="w-full pl-11 pr-10 py-3 bg-black/20 hover:bg-black/30 border border-white/5 hover:border-white/10 rounded-xl text-white placeholder-[#72767d] focus:outline-none focus:bg-black/40 focus:border-[#5865f2]/50 transition-all shadow-inner backdrop-blur-sm"
        />
        {query && (
          <button
            onClick={() => {
              setQuery("");
              setResults([]);
              inputRef.current?.focus();
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-white/10 text-[#b9bbbe] hover:text-white transition-colors"
          >
            <i className="bx bx-x text-xl" />
          </button>
        )}
      </div>

      {/* --- DROPDOWN (Стеклянный стиль) --- */}
      {showResults && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-[#0b0610]/80 backdrop-blur-xl border border-white/10 rounded-xl shadow-[0_20px_40px_-5px_rgba(0,0,0,0.6)] z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
          
          {/* Filter Tabs */}
          <div className="flex border-b border-white/5 p-2 gap-1 bg-white/[0.02]">
            {[
              { key: 'all', label: 'Все' },
              { key: 'users', label: 'Люди' },
              { key: 'messages', label: 'Сообщения' }
            ].map((filter) => (
              <button
                key={filter.key}
                onClick={() => setActiveFilter(filter.key as any)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                  activeFilter === filter.key
                    ? 'bg-[#5865f2] text-white shadow-lg shadow-[#5865f2]/20'
                    : 'text-[#b9bbbe] hover:bg-white/5 hover:text-white'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>

          {/* Results List */}
          <div className="max-h-[400px] overflow-y-auto custom-scrollbar">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2">
                <div className="w-6 h-6 border-2 border-[#5865f2] border-t-transparent rounded-full animate-spin" />
                <span className="text-xs text-[#b9bbbe]">Загрузка...</span>
              </div>
            ) : results.length > 0 ? (
              <div className="p-2 space-y-1">
                {results.map((result) => (
                  <div
                    key={`${result.type}-${result.id}`}
                    className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/10 transition-colors group/item"
                  >
                    <button
                      onClick={() => handleResultClick(result)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left"
                    >
                      <div className="w-10 h-10 bg-gradient-to-br from-[#5865f2] to-[#7113cf] rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg text-white font-bold">
                        {result.avatar ? (
                          <img src={result.avatar} alt="" className="w-full h-full rounded-xl object-cover" />
                        ) : (
                          <i className={`bx ${getResultIcon(result.type)} text-lg`} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-[#dbdee1] group-hover/item:text-white font-medium truncate transition-colors">{result.title}</div>
                        {result.subtitle && (
                          <div className="text-sm text-[#8e9297] truncate">{result.subtitle}</div>
                        )}
                      </div>
                    </button>

                    {/* Кнопка "Написать" для пользователей */}
                    {result.type === 'user' ? (
                      <button
                        onClick={(e) => handleWriteMessage(e, result.id, result.subtitle?.replace('@', '') || '')}
                        className="px-4 py-2 bg-[#5865f2] hover:bg-[#4752c4] text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2 flex-shrink-0"
                      >
                        <i className="bx bx-message-rounded-dots text-lg" />
                        Написать
                      </button>
                    ) : (
                      <span className="text-[10px] font-bold text-[#b9bbbe] bg-white/5 px-2 py-1 rounded-md uppercase tracking-wider group-hover/item:bg-white/10 group-hover/item:text-white transition-colors flex-shrink-0">
                        {result.type === 'server' ? 'Сервер' : 'Чат'}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : query.trim() ? (
              <div className="py-12 text-center text-[#b9bbbe]">
                <i className="bx bx-search-alt text-4xl mb-3 block opacity-50" />
                <p className="font-medium">Ничего не найдено</p>
                <p className="text-sm text-[#72767d]">Попробуйте другой запрос</p>
              </div>
            ) : (
              <div className="py-12 text-center text-[#b9bbbe]">
                <i className="bx bx-command text-4xl mb-3 block opacity-50" />
                <p className="font-medium">Начните поиск</p>
                <p className="text-sm text-[#72767d]">Ищите людей, серверы и сообщения</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Modal wrapper (для Ctrl+K) с размытым фоном
export function SearchModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-24 px-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200" 
        onClick={onClose} 
      />
      
      {/* Wrapper */}
      <div className="w-full max-w-2xl relative z-10 animate-in slide-in-from-top-4 duration-200">
        <SearchBar 
          placeholder="Поиск по всему приложению..." 
          isModal 
          onClose={onClose}
        />
      </div>
    </div>
  );
}