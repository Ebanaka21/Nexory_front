// src/components/status/StatusSelector.tsx
import React, { useState } from "react";
import api from "../../api/axios";

export type UserStatus = 'online' | 'away' | 'busy' | 'offline';

interface StatusSelectorProps {
  currentStatus: UserStatus;
  onStatusChange?: (status: UserStatus) => void;
  compact?: boolean;
}

const statusConfig: Record<UserStatus, { label: string; color: string; icon: string }> = {
  online: { label: 'В сети', color: 'bg-[#43b581]', icon: 'bx-check-circle' },
  away: { label: 'Отошел', color: 'bg-[#faa61a]', icon: 'bx-time' },
  busy: { label: 'Не беспокоить', color: 'bg-[#f04747]', icon: 'bx-minus-circle' },
  offline: { label: 'Невидимый', color: 'bg-[#747f8d]', icon: 'bx-hide' }
};

export default function StatusSelector({ currentStatus, onStatusChange, compact = false }: StatusSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleStatusChange = async (status: UserStatus) => {
    if (status === currentStatus) {
      setIsOpen(false);
      return;
    }

    setLoading(true);
    try {
      await api.put('/users/me', { status });
      onStatusChange?.(status);
      setIsOpen(false);
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Ошибка обновления статуса');
    } finally {
      setLoading(false);
    }
  };

  const current = statusConfig[currentStatus];

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={loading}
        className={`flex items-center gap-2 ${compact ? 'p-1' : 'px-3 py-2'} rounded-lg hover:bg-white/5 transition-colors ${loading ? 'opacity-50 cursor-wait' : ''}`}
      >
        <div className={`w-3 h-3 rounded-full ${current.color}`} />
        {!compact && (
          <span className="text-sm text-[#b9bbbe]">{current.label}</span>
        )}
        <i className={`bx bx-chevron-down text-sm text-[#b9bbbe] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-1 bg-[#0e0e11] border border-[#1f1f22] rounded-lg shadow-xl z-20 overflow-hidden min-w-[180px]">
          {(Object.entries(statusConfig) as [UserStatus, typeof current][]).map(([status, config]) => (
            <button
              key={status}
              onClick={() => handleStatusChange(status)}
              className={`w-full flex items-center gap-3 px-3 py-2 hover:bg-white/5 transition-colors ${
                status === currentStatus ? 'bg-white/10' : ''
              }`}
            >
              <div className={`w-3 h-3 rounded-full ${config.color}`} />
              <span className="text-sm text-white">{config.label}</span>
              {status === currentStatus && (
                <i className="bx bx-check ml-auto text-[#5865f2]" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Компонент индикатора статуса
export function StatusIndicator({ status, size = 'md' }: { status: UserStatus; size?: 'sm' | 'md' | 'lg' }) {
  const sizeClasses = {
    sm: 'w-2 h-2',
    md: 'w-3 h-3',
    lg: 'w-4 h-4'
  };

  return (
    <div className={`${sizeClasses[size]} rounded-full ${statusConfig[status].color}`} />
  );
}












