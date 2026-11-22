import React, { useState } from 'react';

interface FriendRequest {
  id: number;
  sender: {
    id: number;
    username: string;
    display_name: string;
  };
  sent_at: string;
}

interface FriendNotificationProps {
  request: FriendRequest;
  onAccept: (id: number) => void;
  onDecline: (id: number, silent?: boolean) => void;
  onClose: () => void;
}

export default function FriendNotification({ request, onAccept, onDecline, onClose }: FriendNotificationProps) {
  const [showSilentDecline, setShowSilentDecline] = useState(false);
  const [isAccepting, setIsAccepting] = useState(false);
  const [isDeclining, setIsDeclining] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [animationType, setAnimationType] = useState<'accept' | 'decline' | null>(null);

  const handleAccept = async () => {
    if (isAccepting || isDeclining) return; // Предотвращаем множественные клики

    setIsAccepting(true);
    setAnimationType('accept');
    setIsAnimating(true);

    try {
      await onAccept(request.id);
      // Анимация ухода под хедер
      setTimeout(() => {
        onClose();
        // Показываем уведомление об успехе
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg z-70 animate-fade-in';
        notification.textContent = 'Запрос принят!';
        document.body.appendChild(notification);
        setTimeout(() => {
          if (document.body.contains(notification)) {
            document.body.removeChild(notification);
          }
        }, 3000);
      }, 300);
    } catch (error) {
      console.error('Failed to accept friend request:', error);
      setIsAnimating(false);
      setAnimationType(null);
      // Показываем уведомление об ошибке
      const notification = document.createElement('div');
      notification.className = 'fixed top-4 right-4 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg z-70 animate-fade-in';
      notification.textContent = 'Ошибка при принятии запроса';
      document.body.appendChild(notification);
      setTimeout(() => {
        if (document.body.contains(notification)) {
          document.body.removeChild(notification);
        }
      }, 3000);
    } finally {
      setIsAccepting(false);
    }
  };

  const handleDecline = async (silent = false) => {
    if (isAccepting || isDeclining) return; // Предотвращаем множественные клики

    setIsDeclining(true);
    setAnimationType('decline');
    setIsAnimating(true);

    try {
      await onDecline(request.id, silent);
      // Анимация растворения
      setTimeout(() => {
        onClose();
        // Показываем уведомление об успехе
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg z-70 animate-fade-in';
        notification.textContent = silent ? 'Запрос отклонен тихо' : 'Запрос отклонен';
        document.body.appendChild(notification);
        setTimeout(() => {
          if (document.body.contains(notification)) {
            document.body.removeChild(notification);
          }
        }, 3000);
      }, 300);
    } catch (error) {
      console.error('Failed to decline friend request:', error);
      setIsAnimating(false);
      setAnimationType(null);
      // Показываем уведомление об ошибке
      const notification = document.createElement('div');
      notification.className = 'fixed top-4 right-4 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg z-70 animate-fade-in';
      notification.textContent = 'Ошибка при отклонении запроса';
      document.body.appendChild(notification);
      setTimeout(() => {
        if (document.body.contains(notification)) {
          document.body.removeChild(notification);
        }
      }, 3000);
    } finally {
      setIsDeclining(false);
    }
  };

  return (
    <div
      className={`fixed top-20 left-1/2 transform -translate-x-1/2 z-70 bg-[#0b0b0c] border border-[#2D2D2D] rounded-lg p-4 shadow-xl min-w-[320px] max-w-md transition-all duration-300 will-change-transform gpu-accelerated ${
        isAnimating
          ? animationType === 'accept'
            ? 'animate-slide-up opacity-0'
            : 'animate-fade-out opacity-0'
          : 'animate-slide-down opacity-100'
      }`}
      style={{
        contain: 'layout style paint',
        willChange: isAnimating ? 'transform, opacity' : 'auto'
      }}
    >
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 bg-[#5865f2] rounded-full flex items-center justify-center font-bold text-white">
          {request.sender.username.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1">
          <div className="text-white font-medium">Вам новый друг</div>
          <div className="text-[#b9bbbe] text-sm">{request.sender.display_name || request.sender.username}</div>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-white/5 rounded transition-colors"
        >
          <i className="bx bx-x text-xl text-[#b9bbbe]" />
        </button>
      </div>

      <div className="flex gap-2">
        <button
          onClick={handleAccept}
          disabled={isAccepting || isDeclining}
          className="flex-1 px-4 py-2 bg-[#5865f2] hover:bg-[#4752c4] text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isAccepting ? 'Принимаю...' : 'Принять'}
        </button>

        <div className="relative">
          <button
            onMouseEnter={() => setShowSilentDecline(true)}
            onMouseLeave={() => setShowSilentDecline(false)}
            onClick={() => handleDecline(false)}
            disabled={isAccepting || isDeclining}
            className="px-4 py-2 bg-[#2f3136] hover:bg-[#40444b] text-[#b9bbbe] rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isDeclining ? 'Отклоняю...' : 'Отклонить'}
          </button>

          {showSilentDecline && (
            <div className="absolute top-full left-0 mt-1 bg-[#0b0b0c] border border-[#2D2D2D] rounded-lg p-2 shadow-xl min-w-[200px] animate-fade-in">
              <button
                onClick={() => handleDecline(true)}
                className="w-full text-left px-3 py-2 text-[#b9bbbe] hover:bg-[#2D2D2D] rounded transition-colors text-sm"
              >
                <i className="bx bx-hide mr-2" />
                Отклонить тихо
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}