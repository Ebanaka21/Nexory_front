// src/contexts/ThemeContext.tsx
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import { applyAppearancePreferences, loadAppearancePreferences } from '../utils/appearancePreferences';

export type Theme = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}

interface ThemeProviderProps {
  children: ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
}

export function ThemeProvider({
  children,
  defaultTheme = 'dark',
  storageKey = 'nexory-theme'
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(storageKey);
      if (stored === 'dark' || stored === 'light' || stored === 'system') {
        return stored;
      }
    }
    return defaultTheme;
  });

  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('dark');

  // Определяем реальную тему
  useEffect(() => {
    const getResolvedTheme = (): ResolvedTheme => {
      if (theme === 'system') {
        if (typeof window !== 'undefined') {
          return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        return 'dark';
      }
      return theme;
    };

    setResolvedTheme(getResolvedTheme());

    // Слушаем изменения системной темы
    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = () => {
        setResolvedTheme(mediaQuery.matches ? 'dark' : 'light');
      };
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
  }, [theme]);

  // Применяем тему к document
  useEffect(() => {
    const root = document.documentElement;
    
    root.classList.remove('theme-dark', 'theme-light');
    root.classList.add(`theme-${resolvedTheme}`);
    
    // Устанавливаем CSS переменные
    if (resolvedTheme === 'dark') {
      root.style.setProperty('--nx-canvas', '#050505');
      root.style.setProperty('--nx-canvas-2', '#0a0a0e');
      root.style.setProperty('--nx-surface-1', '#111114');
      root.style.setProperty('--nx-surface-2', '#19191f');
      root.style.setProperty('--nx-surface-3', '#24242b');
      root.style.setProperty('--nx-glass-surface', 'rgba(17, 17, 20, 0.78)');
      root.style.setProperty('--nx-glass-surface-2', 'rgba(25, 25, 31, 0.72)');
      root.style.setProperty('--nx-pop', 'rgba(18, 18, 24, 0.96)');
      root.style.setProperty('--nx-line', 'rgba(255, 255, 255, 0.06)');
      root.style.setProperty('--nx-line-strong', 'rgba(255, 255, 255, 0.12)');
      root.style.setProperty('--nx-text', '#f4f4f7');
      root.style.setProperty('--nx-text-muted', '#9b9ba8');
      root.style.setProperty('--nx-text-faint', '#5f5f6e');
      root.style.setProperty('--bg-primary', '#0b0b0c');
      root.style.setProperty('--bg-secondary', '#0e0e11');
      root.style.setProperty('--bg-tertiary', '#1f1f22');
      root.style.setProperty('--bg-accent', '#291A3D');
      root.style.setProperty('--text-primary', '#ffffff');
      root.style.setProperty('--text-secondary', '#b9bbbe');
      root.style.setProperty('--text-muted', '#72767d');
      root.style.setProperty('--border-color', '#1f1f22');
      root.style.setProperty('--accent-color', '#5865f2');
      root.style.setProperty('--accent-hover', '#4752c4');
    } else {
      root.style.setProperty('--nx-canvas', '#f5f6fa');
      root.style.setProperty('--nx-canvas-2', '#eceef4');
      root.style.setProperty('--nx-surface-1', '#ffffff');
      root.style.setProperty('--nx-surface-2', '#f1f2f7');
      root.style.setProperty('--nx-surface-3', '#e7e9ef');
      root.style.setProperty('--nx-glass-surface', 'rgba(255, 255, 255, 0.78)');
      root.style.setProperty('--nx-glass-surface-2', 'rgba(246, 247, 251, 0.72)');
      root.style.setProperty('--nx-pop', 'rgba(255, 255, 255, 0.96)');
      root.style.setProperty('--nx-line', 'rgba(20, 24, 40, 0.10)');
      root.style.setProperty('--nx-line-strong', 'rgba(20, 24, 40, 0.18)');
      root.style.setProperty('--nx-text', '#171923');
      root.style.setProperty('--nx-text-muted', '#555968');
      root.style.setProperty('--nx-text-faint', '#74798a');
      root.style.setProperty('--bg-primary', '#ffffff');
      root.style.setProperty('--bg-secondary', '#f2f3f5');
      root.style.setProperty('--bg-tertiary', '#e3e5e8');
      root.style.setProperty('--bg-accent', '#eef0ff');
      root.style.setProperty('--text-primary', '#060607');
      root.style.setProperty('--text-secondary', '#4e5058');
      root.style.setProperty('--text-muted', '#80848e');
      root.style.setProperty('--border-color', '#e3e5e8');
      root.style.setProperty('--accent-color', '#5865f2');
      root.style.setProperty('--accent-hover', '#4752c4');
    }
  }, [resolvedTheme]);

  useEffect(() => {
    applyAppearancePreferences(loadAppearancePreferences());
  }, []);

  const setTheme = useCallback((newTheme: Theme) => {
    setThemeState(newTheme);
    localStorage.setItem(storageKey, newTheme);
  }, [storageKey]);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}












