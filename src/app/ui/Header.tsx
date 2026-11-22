// src/components/ui/Header.tsx
import React, { useState, useRef, useEffect, lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import type { User } from "../../types/types";

// Lazy loading для поиска
const SearchModal = lazy(() => import("../../components/search/SearchBar").then(m => ({ default: m.SearchModal })));
import NotificationDropdown from "../../components/notifications/NotificationDropdown";
import { ThemeToggle } from "../../components/settings/ThemeSelector";

interface Props {
  user: User | null;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onLogout: () => void;
  onToggleSidebar?: () => void;
}

const Header: React.FC<Props> = ({ user, onOpenLogin, onOpenRegister, onLogout, onToggleSidebar }) => {
  const navigate = useNavigate();
  const [showDropdown, setShowDropdown] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const statusRef = useRef<HTMLDivElement | null>(null);

  // Эффект скролла
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Ctrl+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setShowSearch(true);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Закрытие меню при клике вне
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        !dropdownRef.current?.contains(e.target as Node) &&
        !wrapperRef.current?.contains(e.target as Node) &&
        !statusRef.current?.contains(e.target as Node)
      ) {
        setShowDropdown(false);
        setShowStatusMenu(false);
      }
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  const statusOptions = [
    { label: "В сети", color: "#23a559", icon: "bx-radio-circle-marked" },
    { label: "Отошёл", color: "#f0b232", icon: "bx-time-five" },
    { label: "Не беспокоить", color: "#f23f43", icon: "bx-minus-circle" },
    { label: "Невидимый", color: "#80848e", icon: "bx-hide" },
  ];

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-50 h-16 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] border-b ${
          scrolled
            ? 'bg-[#0b0610]/80 backdrop-blur-xl border-white/5 shadow-lg shadow-black/10'
            : 'bg-[#0b0610]/60 backdrop-blur-xl border-white/5'
        }`}
      >
        <div className="max-w-[1920px] mx-auto px-5 h-full">
          <div className="flex items-center justify-between h-full relative">
            
            {/* --- LEFT: Logo & Sidebar Toggle --- */}
            <div className="flex items-center gap-4 z-20">
              {/* Mobile Burger */}
              <button
                onClick={() => onToggleSidebar?.()}
                className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 active:scale-90 transition-all md:hidden text-white"
                aria-label="Toggle sidebar"
              >
                <i className="bx bx-menu text-2xl" />
              </button>

              {/* Logo */}
              <button
                onClick={() => navigate('/')}
                className="group flex items-center gap-2 focus:outline-none"
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-l group-hover:scale-105 transition-transform duration-300">
                   <img src="/logo.svg" alt="Logo" className="w-16 h-16" />
                </div>
              </button>
            </div>

            {/* --- CENTER: Search Bar (Floating Capsule) --- */}
            {user && (
              <div className="hidden lg:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg z-10 px-4">
                <button
                  onClick={() => setShowSearch(true)}
                  className={`
                    w-full flex items-center gap-3 px-5 py-2.5 rounded-full transition-all duration-300 group
                    ${scrolled 
                       ? 'bg-[#1e1f22]/50 border border-white/5 hover:bg-[#1e1f22]/80 hover:border-white/10' 
                       : 'bg-black/20 border border-white/5 hover:bg-black/40 backdrop-blur-sm'
                    }
                  `}
                >
                  <i className="bx bx-search text-xl text-[#949ba4] group-hover:text-white transition-colors" />
                  <span className="text-[#949ba4] text-sm font-medium group-hover:text-[#dbdee1]">Найти друзей, чаты...</span>
                  <div className="ml-auto flex items-center gap-1.5 opacity-50 group-hover:opacity-100 transition-opacity">
                    <kbd className="h-6 px-2 flex items-center justify-center bg-white/10 rounded-md text-[10px] text-[#dbdee1] font-bold border border-white/5">⌘K</kbd>
                  </div>
                </button>
              </div>
            )}

            {/* --- RIGHT: Actions & Profile --- */}
            <div className="flex items-center gap-2 sm:gap-4 z-20">
              {user ? (
                <>
                  {/* Search Icon (Mobile/Tablet) */}
                  <button
                    onClick={() => setShowSearch(true)}
                    className="lg:hidden w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10 text-[#dbdee1] hover:text-white transition-all"
                  >
                    <i className="bx bx-search text-xl" />
                  </button>

                  <div className="hidden sm:block">
                     <ThemeToggle />
                  </div>

                  {/* Notifications */}
                  <div className="relative">
                     <NotificationDropdown />
                  </div>

                  {/* Divider */}
                  <div className="h-8 w-px bg-white/10 mx-1 hidden sm:block"></div>

                  {/* Profile Section */}
                  <div className="flex items-center gap-3">
                     
                    {/* Status Menu (Desktop) */}
                    <div className="relative hidden md:block" ref={statusRef}>
                      <button
                        onClick={() => setShowStatusMenu(s => !s)}
                        className={`
                          flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all duration-300
                          ${showStatusMenu ? 'bg-white/10 border-white/10' : 'border-transparent hover:bg-white/5'}
                        `}
                      >
                         <div className="relative">
                            <div className="w-2.5 h-2.5 rounded-full bg-[#23a559] shadow-[0_0_8px_#23a559]" />
                            <div className="absolute inset-0 rounded-full bg-[#23a559] animate-ping opacity-40" />
                         </div>
                         <span className="text-sm font-medium text-[#dbdee1]">В сети</span>
                         <i className={`bx bx-chevron-down text-[#949ba4] transition-transform duration-300 ${showStatusMenu ? 'rotate-180' : ''}`} />
                      </button>

                      {/* Status Dropdown (Glass) */}
                      <div className={`
                        absolute right-0 top-full mt-2 w-56 bg-[#110a16]/90 backdrop-blur-2xl border border-white/10 rounded-[24px] shadow-2xl p-2 transition-all duration-200 origin-top-right z-20
                        ${showStatusMenu ? 'opacity-100 scale-100 translate-y-0 visible' : 'opacity-0 scale-95 -translate-y-2 invisible'}
                      `}>
                        <div className="px-3 py-2 text-xs font-bold text-[#949ba4] uppercase tracking-wider">Статус</div>
                        {statusOptions.map((status, i) => (
                          <button
                            key={status.label}
                            onClick={() => setShowStatusMenu(false)}
                            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/10 transition-colors group"
                          >
                            <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: status.color }} />
                            <span className="text-sm text-[#dbdee1] font-medium group-hover:text-white">{status.label}</span>
                            {i === 0 && <i className='bx bx-check ml-auto text-white'></i>}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* User Dropdown */}
                    <div className="relative" ref={wrapperRef}>
                      <button
                        onClick={() => setShowDropdown(s => !s)}
                        className="group flex items-center gap-2 focus:outline-none"
                      >
                        <div className="relative">
                           <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#5865f2] to-[#7113cf] p-0.5 shadow-lg group-hover:shadow-[#5865f2]/40 transition-shadow">
                             <div className="w-full h-full rounded-full bg-[#0b0610] flex items-center justify-center overflow-hidden">
                                {user.avatar ? (
                                   <img src={user.avatar} className="w-full h-full object-cover" alt="" />
                                ) : (
                                   <span className="text-white font-bold text-sm">{(user.display_name || user.username || '?')[0].toUpperCase()}</span>
                                )}
                             </div>
                           </div>
                           <div className="absolute bottom-0 right-0 w-3 h-3 bg-[#23a559] border-[2px] border-[#0b0610] rounded-full"></div>
                        </div>
                      </button>

                      {/* Profile Menu (Glass) */}
                      <div className={`
                        absolute right-0 top-full mt-3 w-72 bg-[#110a16]/90 backdrop-blur-2xl border border-white/10 rounded-[28px] shadow-2xl overflow-hidden transition-all duration-300 origin-top-right z-20
                        ${showDropdown ? 'opacity-100 scale-100 translate-y-0 visible' : 'opacity-0 scale-95 -translate-y-2 invisible'}
                      `}
                        ref={dropdownRef}
                      >
                        {/* Header */}
                        <div className="p-5 bg-gradient-to-b from-white/5 to-transparent border-b border-white/5">
                           <div className="text-white font-bold text-lg truncate">{user.display_name || user.username}</div>
                           <div className="text-[#949ba4] text-sm">@{user.username}</div>
                        </div>

                        {/* Menu Items */}
                        <div className="p-2 space-y-1">
                          {[
                            { icon: "bx-user", label: "Профиль", action: () => navigate(`/profile/${user.username}`) },
                            { icon: "bx-cog", label: "Настройки", action: () => navigate(`/settings`) },
                            { icon: "bx-palette", label: "Внешний вид", action: () => navigate(`/appearance`) },
                          ].map((item) => (
                            <button
                              key={item.label}
                              onClick={() => { item.action(); setShowDropdown(false); }}
                              className="w-full flex items-center gap-3 px-4 py-3 rounded-[16px] text-[#dbdee1] hover:bg-white/10 hover:text-white transition-all group"
                            >
                              <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-[#5865f2] group-hover:text-white transition-colors">
                                 <i className={`bx ${item.icon} text-lg`} />
                              </div>
                              <span className="font-medium text-sm">{item.label}</span>
                            </button>
                          ))}
                          
                          <div className="h-px bg-white/5 my-1 mx-2"></div>

                          {/* Support */}
                          <button
                            onClick={() => { navigate('/donate'); setShowDropdown(false); }}
                            className="w-full flex items-center gap-3 px-4 py-3 rounded-[16px] text-[#dbdee1] hover:bg-[#5865f2]/10 hover:text-[#5865f2] transition-all group"
                          >
                             <i className="bx bxs-heart text-xl text-[#f23f43] group-hover:scale-110 transition-transform"></i>
                             <span className="font-medium text-sm">Поддержать проект</span>
                          </button>

                          {/* Logout */}
                          <button
                            onClick={() => { onLogout(); setShowDropdown(false); }}
                            className="w-full flex items-center gap-3 px-4 py-3 rounded-[16px] text-[#f23f43] hover:bg-[#f23f43]/10 transition-all"
                          >
                            <i className="bx bx-log-out text-xl" />
                            <span className="font-medium text-sm">Выйти</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                /* Auth Buttons (Modern) */
                <div className="flex items-center gap-3">
                  <button
                    onClick={onOpenLogin}
                    className="px-5 py-2.5 text-[#dbdee1] hover:text-white font-medium text-sm transition-colors"
                  >
                    Войти
                  </button>
                  <button
                    onClick={onOpenRegister}
                    className="px-6 py-2.5 bg-[#5865f2] hover:bg-[#4752c4] text-white rounded-full font-bold text-sm shadow-[0_0_20px_rgba(88,101,242,0.4)] hover:shadow-[0_0_30px_rgba(88,101,242,0.6)] hover:scale-105 active:scale-95 transition-all duration-300"
                  >
                    Регистрация
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Search Modal Lazy Load */}
      {showSearch && (
        <Suspense fallback={null}>
          <SearchModal isOpen={showSearch} onClose={() => setShowSearch(false)} />
        </Suspense>
      )}
    </>
  );
};

export default Header;