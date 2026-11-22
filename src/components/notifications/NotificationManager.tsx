import { useState, useEffect, useCallback, useRef } from 'react';
import { useNotifications, type Notification } from '../../contexts/NotificationsContext';

interface ToastItem {
  notification: Notification;
  visible: boolean;
}

interface NotificationManagerProps {
  user: { id: number; username: string } | null;
}

export default function NotificationManager({ user }: NotificationManagerProps) {
  const { notifications, markAsRead } = useNotifications();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const shownIdsRef = useRef<Set<string>>(new Set());
  const MAX_TOASTS = 4;

  // Detect new notifications and show as toasts
  useEffect(() => {
    if (!user) return;

    const newNotifs = notifications.filter(
      n => !n.read && !shownIdsRef.current.has(n.id)
    );

    if (newNotifs.length === 0) return;

    newNotifs.forEach(n => {
      shownIdsRef.current.add(n.id);
    });

    setToasts(prev => {
      const next = newNotifs.map(notification => ({ notification, visible: true }));
      return [...next, ...prev].slice(0, MAX_TOASTS);
    });
  }, [notifications, user]);

  // Auto-dismiss toasts after 5 seconds
  useEffect(() => {
    if (toasts.length === 0) return;

    const timer = setTimeout(() => {
      setToasts(prev => {
        if (prev.length === 0) return prev;
        // Start fade-out on the oldest visible toast
        const idx = prev.findIndex(t => t.visible);
        if (idx === -1) return prev;
        const updated = [...prev];
        updated[idx] = { ...updated[idx], visible: false };
        return updated;
      });
    }, 5000);

    return () => clearTimeout(timer);
  }, [toasts]);

  // Remove toast after fade-out animation
  useEffect(() => {
    const hiddenToast = toasts.find(t => !t.visible);
    if (!hiddenToast) return;

    const timer = setTimeout(() => {
      setToasts(prev => prev.filter(t => t.notification.id !== hiddenToast.notification.id));
    }, 300);

    return () => clearTimeout(timer);
  }, [toasts]);

  const handleDismiss = useCallback((id: string) => {
    setToasts(prev =>
      prev.map(t => t.notification.id === id ? { ...t, visible: false } : t)
    );
    markAsRead(id);
  }, [markAsRead]);

  const handleClick = useCallback((notification: Notification) => {
    if (notification.url) {
      window.location.href = notification.url;
    }
    handleDismiss(notification.id);
  }, [handleDismiss]);

  const getIcon = (type: Notification['type']) => {
    switch (type) {
      case 'message': return 'bx bxs-message-rounded-dots';
      case 'friend_request': return 'bx bxs-user-plus';
      case 'mention': return 'bx bxs-at';
      case 'server_invite': return 'bx bxs-planet';
      case 'system': return 'bx bxs-bell';
      default: return 'bx bxs-bell';
    }
  };

  const formatToastTime = (timestamp: string) => {
    const deltaMs = Date.now() - new Date(timestamp).getTime();
    if (Number.isNaN(deltaMs) || deltaMs < 0) return 'только что';
    const mins = Math.floor(deltaMs / 60000);
    if (mins < 1) return 'только что';
    if (mins < 60) return `${mins} мин назад`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} ч назад`;
    return new Date(timestamp).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getTypeLabel = (type: Notification['type']) => {
    switch (type) {
      case 'message': return 'Новое сообщение';
      case 'friend_request': return 'Запрос в друзья';
      case 'mention': return 'Упоминание';
      case 'server_invite': return 'Приглашение';
      case 'system': return 'Системное уведомление';
      default: return 'Уведомление';
    }
  };

  if (!user || toasts.length === 0) return null;

  return (
    <div className="fixed right-3 bottom-3 sm:right-4 sm:bottom-4 z-[80] flex flex-col gap-2.5 pointer-events-none">
      {toasts.map(({ notification, visible }) => (
        <div
          key={notification.id}
          onClick={() => handleClick(notification)}
          className={`
            pointer-events-auto cursor-pointer w-[min(380px,calc(100vw-1rem))]
            bg-[linear-gradient(135deg,rgba(21,23,30,0.95),rgba(17,17,17,0.95))]
            backdrop-blur-2xl border border-white/10 rounded-2xl p-3.5 shadow-2xl shadow-black/50
            transition-all duration-300 transform-gpu
            overflow-hidden
            ${visible
              ? 'opacity-100 translate-x-0 scale-100'
              : 'opacity-0 translate-x-8 scale-[0.98]'
            }
          `}
        >
          <div className="absolute inset-0 opacity-60 pointer-events-none" style={{ background: 'radial-gradient(circle at 100% 0%, rgba(88,101,242,0.18), transparent 50%)' }} />

          <div className="relative z-10 w-full">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#9fa7c8] font-semibold truncate">Nexory</p>
                <p className="text-[11px] text-[#7f8798] truncate">{getTypeLabel(notification.type)}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] text-[#8f96a9]">{formatToastTime(notification.timestamp)}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); handleDismiss(notification.id); }}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
                  title="Закрыть"
                >
                  <i className="bx bx-x text-lg text-[#b9bbbe]"></i>
                </button>
              </div>
            </div>

            <div className="flex items-start gap-3">
              {notification.avatar ? (
                <img
                  src={notification.avatar}
                  alt=""
                  className="w-11 h-11 rounded-xl object-cover border border-white/10 shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-[#5865f2]/20 border border-[#5865f2]/35 flex items-center justify-center shrink-0">
                  <i className={`${getIcon(notification.type)} text-lg text-[#8d9cff]`}></i>
                </div>
              )}

              <div className="flex-1 min-w-0">
                <div className="text-white font-semibold text-sm leading-tight truncate">{notification.title}</div>
                <div className="text-[#c5cad4] text-xs mt-1 leading-snug line-clamp-2">{notification.body}</div>
                {notification.url && (
                  <div className="mt-2">
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 text-[11px] text-[#d9deea]">
                      <i className="bx bx-right-arrow-alt text-sm"></i>
                      Открыть
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/5">
            <div className={`h-full bg-gradient-to-r from-[#5865f2] via-[#6d7bff] to-[#7453d1] ${visible ? 'animate-[toast-progress_5s_linear_forwards]' : ''}`}></div>
          </div>
        </div>
      ))}
    </div>
  );
}
