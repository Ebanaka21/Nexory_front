// src/components/notifications/NotificationDropdown.tsx
import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../contexts/NotificationsContext';
import type { Notification } from '../../contexts/NotificationsContext';

export default function NotificationDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearNotification } = useNotifications();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNotificationClick = (notification: Notification) => {
    markAsRead(notification.id);
    if (notification.url) {
      navigate(notification.url);
    }
    setIsOpen(false);
  };

  const getNotificationIcon = (type: Notification['type']) => {
    switch (type) {
      case 'message':
        return 'bx-message-detail';
      case 'friend_request':
        return 'bx-user-plus';
      case 'mention':
        return 'bx-at';
      case 'server_invite':
        return 'bx-server';
      case 'system':
      default:
        return 'bx-bell';
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();

    if (diff < 60000) return 'Только что';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} мин.`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} ч.`;
    return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-lg hover:bg-white/5 transition-colors"
        aria-label="Уведомления"
      >
        <i className="bx bx-bell text-xl text-[#b9bbbe]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#f04747] text-white text-xs rounded-full flex items-center justify-center font-medium">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-[#0e0e11] border border-[#1f1f22] rounded-lg shadow-xl z-20 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#1f1f22]">
            <h3 className="font-semibold text-white">Уведомления</h3>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="text-sm text-[#5865f2] hover:text-[#4752c4] transition-colors"
              >
                Прочитать все
              </button>
            )}
          </div>

          {/* Notifications List */}
          <div className="max-h-96 overflow-y-auto">
            {notifications.length > 0 ? (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`flex items-start gap-3 p-4 hover:bg-white/5 transition-colors cursor-pointer border-b border-[#1f1f22] last:border-0 ${
                    !notification.read ? 'bg-[#5865f2]/10' : ''
                  }`}
                  onClick={() => handleNotificationClick(notification)}
                >
                  {/* Icon/Avatar */}
                  <div className="flex-shrink-0">
                    {notification.avatar ? (
                      <img
                        src={notification.avatar}
                        alt=""
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 bg-[#5865f2] rounded-full flex items-center justify-center">
                        <i className={`bx ${getNotificationIcon(notification.type)} text-white`} />
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-white text-sm truncate">
                        {notification.title}
                      </p>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          clearNotification(notification.id);
                        }}
                        className="text-[#b9bbbe] hover:text-white transition-colors flex-shrink-0"
                      >
                        <i className="bx bx-x text-lg" />
                      </button>
                    </div>
                    <p className="text-sm text-[#b9bbbe] line-clamp-2 mt-0.5">
                      {notification.body}
                    </p>
                    <p className="text-xs text-[#72767d] mt-1">
                      {formatTime(notification.timestamp)}
                    </p>
                  </div>

                  {/* Unread indicator */}
                  {!notification.read && (
                    <div className="w-2 h-2 bg-[#5865f2] rounded-full flex-shrink-0 mt-2" />
                  )}
                </div>
              ))
            ) : (
              <div className="py-12 text-center">
                <i className="bx bx-bell-off text-4xl text-[#b9bbbe] mb-2 block" />
                <p className="text-[#b9bbbe]">Нет уведомлений</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}


