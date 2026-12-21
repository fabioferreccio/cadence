import { useEffect, useState } from 'react';
import type { ThemeMode } from '../api/cadenceClient';

export function resolveTheme(theme: ThemeMode): 'dark' | 'light' {
  if (theme === 'light' || theme === 'dark') {
    return theme;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return 'dark';
}

export function useTheme(theme: ThemeMode): 'dark' | 'light' {
  const [resolved, setResolved] = useState<'dark' | 'light'>(() => resolveTheme(theme));

  useEffect(() => {
    const apply = (next: 'dark' | 'light') => {
      setResolved(next);
      document.documentElement.dataset.theme = next;
      document.body.classList.toggle('light', next === 'light');
    };

    apply(resolveTheme(theme));

    if (theme !== 'system' || typeof window.matchMedia !== 'function') {
      return;
    }

    const media = window.matchMedia('(prefers-color-scheme: light)');
    const handler = (event: MediaQueryListEvent) => {
      apply(event.matches ? 'light' : 'dark');
    };

    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handler);
      return () => media.removeEventListener('change', handler);
    }
    return undefined;
  }, [theme]);

  return resolved;
}
