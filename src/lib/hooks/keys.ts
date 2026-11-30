'use client';

// React Query hooks for activation keys. Query keys start with 'keys', so one
// invalidation refreshes the list and every key page after a change.

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { platformApi } from '@/lib/api/endpoints';
import type { KeyCreate, KeyDetail, KeyListQuery } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';

export const keysQk = {
  all: ['keys'] as const,
  list: (q: KeyListQuery) => ['keys', 'list', q] as const,
  detail: (id: string) => ['keys', 'detail', id] as const,
};

/** The list keeps showing the last page while a new search loads, as pos-business's item list does. */
export function useKeys(q: KeyListQuery) {
  return useQuery({
    queryKey: keysQk.list(q),
    queryFn: ({ signal }) => platformApi.keys.list(q, signal),
    placeholderData: keepPreviousData,
  });
}

export function useKey(id: string) {
  return useQuery({
    queryKey: keysQk.detail(id),
    queryFn: () => platformApi.keys.get(id),
    enabled: Boolean(id),
  });
}

/** Errors stay with the form that made them (field messages), so no toast here. */
export function useCreateKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: KeyCreate) => platformApi.keys.create(body),
    onSuccess: (key) => {
      qc.setQueryData(keysQk.detail(key.id), key);
      void qc.invalidateQueries({ queryKey: ['keys', 'list'] });
      toast.success(`${key.shortName} made`);
    },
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
      // An install's row shows its key's state.
      void qc.invalidateQueries({ queryKey: ['installs'] });
      toast.success(`${key.shortName} revoked`);
    },
    onError: (e) => toast.error(describeError(e)),
  });
}
