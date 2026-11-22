// src/components/settings/ThemeSelector.tsx
import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import type { Theme } from '../../contexts/ThemeContext';

interface ThemeSelectorProps {
  compact?: boolean;
}

const themes: { value: Theme; label: string; icon: string }[] = [
  { value: 'light', label: 'Светлая', icon: 'bx-sun' },
  { value: 'dark', label: 'Темная', icon: 'bx-moon' },
  { value: 'system', label: 'Системная', icon: 'bx-laptop' },
];

export default function ThemeSelector({ compact = false }: ThemeSelectorProps) {
  const { theme, setTheme, resolvedTheme } = useTheme();

  if (compact) {
    return (
      <button
        onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
        className="p-2 rounded-lg hover:bg-[var(--bg-tertiary)] transition-colors"
        title={resolvedTheme === 'dark' ? 'Светлая тема' : 'Темная тема'}
      >
        <i className={`bx ${resolvedTheme === 'dark' ? 'bx-sun' : 'bx-moon'} text-xl text-[var(--text-secondary)]`} />
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
        Тема оформления
      </label>
      <div className="flex gap-2">
        {themes.map((t) => (
          <button
            key={t.value}
            onClick={() => setTheme(t.value)}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg transition-colors ${
              theme === t.value
                ? 'bg-[#5865f2] text-white'
                : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]/80'
            }`}
          >
            <i className={`bx ${t.icon} text-xl`} />
            <span className="text-sm font-medium">{t.label}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-[var(--text-muted)] mt-2">
        {theme === 'system' 
          ? `Используется ${resolvedTheme === 'dark' ? 'темная' : 'светлая'} тема на основе настроек системы`
          : `Выбрана ${theme === 'dark' ? 'темная' : 'светлая'} тема`}
      </p>
    </div>
  );
}

// Компонент для быстрого переключения в Header
export function ThemeToggle() {
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      className="p-2 rounded-lg hover:bg-white/5 transition-colors"
      title={resolvedTheme === 'dark' ? 'Светлая тема' : 'Темная тема'}
    >
      <i className={`bx ${resolvedTheme === 'dark' ? 'bx-sun' : 'bx-moon'} text-xl text-[#b9bbbe]`} />
    </button>
  );
}


