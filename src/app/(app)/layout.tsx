'use client';

import * as React from 'react';
import { RequireAuth } from '@/components/auth/require-auth';
import { RequirePlatformAdmin } from '@/components/frame/require-platform-admin';
import { Sidebar, useSidebarCollapsed } from '@/components/shell/sidebar';

/**
 * pos-business's shell (src/app/(app)/layout.tsx at ee9e134): the shell owns
 * the viewport, the sidebar is a full-height rail, and each screen's PageShell
 * supplies the top bar and the one scroll region beside it.
 */
function Shell({ children }: { children: React.ReactNode }) {
  const { collapsed, toggle } = useSidebarCollapsed();

  return (
    <div className="flex h-screen overflow-hidden bg-bg">
      <Sidebar collapsed={collapsed} onToggle={toggle} />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

/**
 * Signed in (RequireAuth), then a platform admin (RequirePlatformAdmin), then
 * the shell. Nothing of the shell, not even its navigation, renders for a
 * signed-in account that is not an admin.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <RequirePlatformAdmin>
        <Shell>{children}</Shell>
      </RequirePlatformAdmin>
    </RequireAuth>
  );
}
