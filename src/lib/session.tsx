'use client';

// Who is signed in to the admin. pos-business's session also holds the
// business picked in its header; the admin's lists belong to no business, so
// this holds only the platform admin and the way out.
//
// `me` comes from `GET /v1/platform/me`, the same query the gate
// (RequirePlatformAdmin) runs, so the shell reads it from the cache and makes
// no second request.

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi, platformApi } from '@/lib/api/endpoints';
import { tokenStore } from '@/lib/api/client';
import type { PlatformMe } from '@/lib/api/types';

export const ME_QUERY_KEY = ['platform', 'me'] as const;

/** The gate's query. 4xx is never retried (the app's QueryClient rule). */
export function useMeQuery() {
  return useQuery({ queryKey: ME_QUERY_KEY, queryFn: platformApi.me });
}

/** Sign out: tell the server, then forget the session here whatever it said. */
export function useSignOut(): () => Promise<void> {
  const router = useRouter();
  const qc = useQueryClient();
  return React.useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      /* signing out locally matters more than the server round-trip */
    }
    tokenStore.clear();
    qc.clear();
    router.replace('/login');
  }, [qc, router]);
}

export interface AdminSession {
  me: PlatformMe | undefined;
  signOut: () => Promise<void>;
}

export function useAdmin(): AdminSession {
  const { data } = useMeQuery();
  const signOut = useSignOut();
  return { me: data, signOut };
}
