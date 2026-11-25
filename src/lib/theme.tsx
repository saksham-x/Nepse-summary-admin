import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { readStored, writeStored } from './storage';

export type ThemePreference = 'system' | 'light' | 'dark';

// Same key and shape as the inline script in index.html, which applies the theme before first paint.
const KEY = 'nepse-summary:preferences';
const isStored = (v: unknown): v is { theme: ThemePreference } => ['system', 'light', 'dark'].includes((v as { theme?: string } | null)?.theme ?? '');

const ThemeContext = createContext<{ theme: ThemePreference; setTheme: (t: ThemePreference) => void } | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemePreference>(() => readStored(KEY, { theme: 'system' as ThemePreference }, isStored).theme);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
    writeStored(KEY, { theme });
  }, [theme, systemDark]);
  const value = useMemo(() => ({ theme, setTheme }), [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
