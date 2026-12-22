'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { ConfirmCodeHost } from '@/components/auth/confirm-code-dialog';
import { RequireAuth } from '@/components/auth/require-auth';
import { RequirePlatformAdmin } from '@/components/frame/require-platform-admin';
import { CommandPalette } from '@/components/shell/command-palette';
import { PageShell } from '@/components/shell/page-shell';
import { ShellContext } from '@/components/shell/shell-context';
import { Sidebar } from '@/components/shell/sidebar';
import type { PlatformMe } from '@/lib/api/types';
import { activeNavItem, itemsFor } from '@/lib/nav';
import { useAdmin } from '@/lib/session';
import { useThemeClass } from '@/lib/theme';

/**
 * Callvcal super admin's shell (src/components/admin/PlatformShell.jsx): the rail, then the page
 * with its own top bar and one scroll region. A section the admin's role does not open sends them
 * to the first one it does. The server refuses it anyway; this only decides what is shown.
 */
function Shell({ me, signOut, children }: { me: PlatformMe; signOut: () => Promise<void>; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [palette, setPalette] = React.useState(false);
  useThemeClass();

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((o) => !o);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const section = activeNavItem(pathname);
  const allowed = !section || me.permissions.includes(section.capability);
  const first = itemsFor(me.permissions)[0]?.href;
  React.useEffect(() => {
    if (!allowed && first) router.replace(first);
  }, [allowed, first, router]);

  const value = React.useMemo(() => ({ me, signOut, openPalette: () => setPalette(true) }), [me, signOut]);

  return (
    <ShellContext.Provider value={value}>
      <div className="flex h-screen overflow-hidden bg-bg">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">{allowed ? children : <NoAccess />}</div>
        <CommandPalette open={palette} onOpenChange={setPalette} permissions={me.permissions} />
        <ConfirmCodeHost />
      </div>
    </ShellContext.Provider>
  );
}

function NoAccess() {
  return (
    <PageShell title="No access">
      <div className="flex h-full flex-col items-center justify-center gap-3 p-10 text-center">
        <div className="flex size-14 items-center justify-center rounded-[18px] bg-warning-soft text-warning">
          <Lock size={26} />
        </div>
        <p className="text-[16px] font-bold text-fg">You don&rsquo;t have access to this section</p>
        <p className="max-w-md text-[13px] text-fg-muted">
          Your admin role doesn&rsquo;t include it. Ask a Super Admin to add it in Admin Management → Role.
        </p>
      </div>
    </PageShell>
  );
}

function SignedInShell({ children }: { children: React.ReactNode }) {
  const { me, signOut } = useAdmin();
  // RequirePlatformAdmin renders this only once `me` is in the cache.
  return me ? (
    <Shell me={me} signOut={signOut}>
      {children}
    </Shell>
  ) : null;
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
        <SignedInShell>{children}</SignedInShell>
      </RequirePlatformAdmin>
    </RequireAuth>
  );
}
