'use client';

// React Query hooks for installs. Query keys start with 'installs', so an
// erase (or a key's revoke) refreshes every list and page that shows one.

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { platformApi } from '@/lib/api/endpoints';
import type { InstallListQuery, InstallSummary, Paged } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';

export const installsQk = {
  all: ['installs'] as const,
  list: (q: InstallListQuery) => ['installs', 'list', q] as const,
  verified: (q: InstallListQuery) => ['installs', 'verified', q] as const,
  detail: (id: string) => ['installs', 'detail', id] as const,
};

export function useInstalls(q: InstallListQuery, enabled = true) {
  return useQuery({
    queryKey: installsQk.list(q),
    queryFn: ({ signal }) => platformApi.installs.list(q, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** The most "Verified" asks for, of each method: the API filters on one value only. */
export const VERIFIED_FETCH_LIMIT = 200;

/**
 * "Verified" = Google or SMS. The admin API's `verification` takes one value,
 * so both are asked for (up to 200 each) and merged, latest check-in first;
 * the page then pages through the merged list itself.
 */
export function useVerifiedInstalls(q: Omit<InstallListQuery, 'verification' | 'page' | 'limit'>, enabled: boolean) {
  return useQuery({
    queryKey: installsQk.verified(q),
    queryFn: async ({ signal }): Promise<Paged<InstallSummary>> => {
      const ask = (verification: 'GOOGLE' | 'PHONE') =>
        platformApi.installs.list({ ...q, verification, page: 1, limit: VERIFIED_FETCH_LIMIT }, signal);
      const [google, phone] = await Promise.all([ask('GOOGLE'), ask('PHONE')]);
      const items = [...google.items, ...phone.items].sort((a, b) => b.lastCheckInAt.localeCompare(a.lastCheckInAt));
      return { items, total: google.total + phone.total, page: 1, limit: items.length };
    },
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useInstall(id: string) {
  return useQuery({
    queryKey: installsQk.detail(id),
    queryFn: () => platformApi.installs.get(id),
    enabled: Boolean(id),
  });
}

export function useEraseInstall() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => platformApi.installs.erase(id),
    onSuccess: (install) => {
      qc.setQueryData(installsQk.detail(install.id), install);
      void qc.invalidateQueries({ queryKey: installsQk.all });
      void qc.invalidateQueries({ queryKey: ['keys'] });
      toast.success('Personal data erased');
    },
    onError: (e) => toast.error(describeError(e)),
  });
}
