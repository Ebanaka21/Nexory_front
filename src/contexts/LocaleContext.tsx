// src/contexts/LocaleContext.tsx
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import type { ReactNode } from 'react';
import { type Locale, type Translations, getTranslations } from '../i18n';

interface LocaleContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Translations;
}

const LocaleContext = createContext<LocaleContextType | null>(null);

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error('useLocale must be used within LocaleProvider');
  }
  return context;
}

// Хук для быстрого доступа к переводам
export function useTranslation() {
  const { t } = useLocale();
  return t;
}

interface LocaleProviderProps {
  children: ReactNode;
  defaultLocale?: Locale;
  storageKey?: string;
}

export function LocaleProvider({
  children,
  defaultLocale = 'ru',
  storageKey = 'nexory-locale'
}: LocaleProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(storageKey);
      if (stored === 'ru' || stored === 'en') {
        return stored;
      }
      // Определяем язык браузера
      const browserLang = navigator.language.slice(0, 2);
      if (browserLang === 'ru' || browserLang === 'en') {
        return browserLang;
      }
    }
    return defaultLocale;
  });

  const setLocale = useCallback((newLocale: Locale) => {
    setLocaleState(newLocale);
    localStorage.setItem(storageKey, newLocale);
    document.documentElement.lang = newLocale;
  }, [storageKey]);

  // Устанавливаем язык документа
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const t = useMemo(() => getTranslations(locale), [locale]);

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </LocaleContext.Provider>
  );
}


