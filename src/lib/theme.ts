'use client';

import * as React from 'react';
import { browserStore } from '@/lib/browser-store';

const store = browserStore('eia.theme', 'light');

export type Theme = 'light' | 'dark';

export function useTheme(): { theme: Theme; setTheme: (t: Theme) => void } {
  const theme: Theme = store.use() === 'dark' ? 'dark' : 'light';
  return { theme, setTheme: store.set };
}

/** Paints the theme on <html> while the console is open; the sign-in page stays light. */
export function useThemeClass() {
  const { theme } = useTheme();
  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    return () => document.documentElement.classList.remove('dark');
  }, [theme]);
}
