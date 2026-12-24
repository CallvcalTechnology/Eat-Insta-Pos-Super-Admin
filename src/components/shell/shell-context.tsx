'use client';

// What the top bar of every page needs from the shell around it. A page rendered outside the shell
// (a test) has none, and its top bar then shows the title only.

import * as React from 'react';
import type { PlatformMe } from '@/lib/api/types';

export interface ShellValue {
  me: PlatformMe;
  openPalette: () => void;
  signOut: () => Promise<void>;
}

export const ShellContext = React.createContext<ShellValue | null>(null);
export const useShell = (): ShellValue | null => React.useContext(ShellContext);

/** A read-only admin sees everything their role opens and changes none of it: the server refuses each change (pos-backend capabilities.ts). */
export const useMayChange = (): boolean => useShell()?.me.role.key !== 'read_only';
