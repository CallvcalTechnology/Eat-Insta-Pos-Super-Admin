'use client';

// React Query hooks for the stores the app registered. Query keys start with
// 'app-businesses'; a PIN reset refreshes the store's page.

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { platformApi } from '@/lib/api/endpoints';
import type { AppBusinessListQuery } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';

export const appBusinessesQk = {
  all: ['app-businesses'] as const,
  list: (q: AppBusinessListQuery) => ['app-businesses', 'list', q] as const,
  detail: (id: string) => ['app-businesses', 'detail', id] as const,
};

export function useAppBusinesses(q: AppBusinessListQuery) {
  return useQuery({
    queryKey: appBusinessesQk.list(q),
    queryFn: ({ signal }) => platformApi.appBusinesses.list(q, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAppBusiness(id: string) {
  return useQuery({
    queryKey: appBusinessesQk.detail(id),
    queryFn: () => platformApi.appBusinesses.get(id),
    enabled: Boolean(id),
  });
}

/** Opens an owner PIN reset for 24 hours; the phone offers it at its next sync. */
export function useOpenPinReset(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => platformApi.appBusinesses.openPinReset(id, reason),
    onSuccess: (answer) => {
      qc.setQueryData(appBusinessesQk.detail(id), answer.store);
      void qc.invalidateQueries({ queryKey: appBusinessesQk.all });
      toast.success('PIN reset opened for 24 hours');
    },
    onError: (e) => toast.error(describeError(e)),
  });
}

export function useCancelPinReset(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ticketId: string) => platformApi.appBusinesses.cancelPinReset(id, ticketId),
    onSuccess: (store) => {
      qc.setQueryData(appBusinessesQk.detail(id), store);
      void qc.invalidateQueries({ queryKey: appBusinessesQk.all });
      toast.success('PIN reset cancelled');
    },
    onError: (e) => toast.error(describeError(e)),
  });
}
