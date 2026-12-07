'use client';

// React Query hooks for activation keys. Query keys start with 'keys', so one
// invalidation refreshes the list and every key page after a change.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { platformApi } from '@/lib/api/endpoints';
import type { KeyDetail } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { offlineStoresQk } from '@/lib/hooks/offline-stores';

export const keysQk = {
  all: ['keys'] as const,
  detail: (id: string) => ['keys', 'detail', id] as const,
};

export function useKey(id: string) {
  return useQuery({
    queryKey: keysQk.detail(id),
    queryFn: () => platformApi.keys.get(id),
    enabled: Boolean(id),
  });
}

export function useRevokeKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      platformApi.keys.revoke(id, reason ? { reason } : {}),
    onSuccess: (key: KeyDetail) => {
      qc.setQueryData(keysQk.detail(key.id), key);
      void qc.invalidateQueries({ queryKey: keysQk.all });
      // An install's row and a store's row show their key's state.
      void qc.invalidateQueries({ queryKey: ['installs'] });
      void qc.invalidateQueries({ queryKey: offlineStoresQk.all });
      toast.success(`${key.shortName} revoked`);
    },
    onError: (e) => toast.error(describeError(e)),
  });
}
