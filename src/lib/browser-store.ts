// A value kept in localStorage and read through useSyncExternalStore: the server and the hydrating
// client agree on the fallback, then the stored value is adopted (no state written from an effect).
// For preferences only. Sign-in tokens are never here (src/lib/api/client.ts: HttpOnly cookie + sessionStorage).

import * as React from 'react';

export function browserStore(key: string, fallback: string) {
  const listeners = new Set<() => void>();
  let memory: string | null = null;
  const get = (): string => {
    try {
      return window.localStorage.getItem(key) ?? memory ?? fallback;
    } catch {
      return memory ?? fallback; // private mode: this tab only
    }
  };
  return {
    set(value: string) {
      memory = value;
      try {
        window.localStorage.setItem(key, value);
      } catch {
        /* nothing to persist to */
      }
      listeners.forEach((l) => l());
    },
    use: (): string =>
      React.useSyncExternalStore(
        (fn) => {
          listeners.add(fn);
          return () => listeners.delete(fn);
        },
        get,
        () => fallback,
      ),
  };
}
