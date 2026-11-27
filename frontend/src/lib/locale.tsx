'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { t as translate, getLocale, setLocale, type Locale, type TranslationKey } from './i18n';

interface LocaleContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue>({ locale: 'bn', setLocale: () => {} });

/** App-wide locale state. Toggles re-render the whole tree (no reload needed). */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('bn');

  // Hydrate from localStorage after mount to avoid SSR/CSR mismatch.
  useEffect(() => {
    setLocaleState(getLocale());
  }, []);

  const set = useCallback((l: Locale) => {
    setLocale(l);
    setLocaleState(l);
  }, []);

  const value = useMemo(() => ({ locale, setLocale: set }), [locale, set]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  return useContext(LocaleContext);
}

/** Reactive t(): components re-render when the locale flips. */
export function useT() {
  const { locale } = useLocale();
  return useMemo(() => (key: TranslationKey, vars?: Record<string, string | number>) => translate(key, locale, vars), [locale]);
}
