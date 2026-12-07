'use client';

// React Query hooks for installs. Query keys start with 'installs', so an
// erase (or a key's revoke) refreshes every list and page that shows one.

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { platformApi } from '@/lib/api/endpoints';
import type { InstallListQuery } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { offlineStoresQk } from '@/lib/hooks/offline-stores';

export const installsQk = {
  all: ['installs'] as const,
  list: (q: InstallListQuery) => ['installs', 'list', q] as const,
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
      void qc.invalidateQueries({ queryKey: offlineStoresQk.all });
      toast.success('Personal data erased');
    },
    onError: (e) => toast.error(describeError(e)),
  });
}
