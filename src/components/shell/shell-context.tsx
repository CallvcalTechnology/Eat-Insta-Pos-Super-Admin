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
