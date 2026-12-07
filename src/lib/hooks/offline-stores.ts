'use client';

// React Query hooks for offline stores. Query keys start with 'offline-stores', so
// an install's erase or a store's sales erase refreshes the list and the page too.

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { platformApi } from '@/lib/api/endpoints';
import type { OfflineStoreListQuery } from '@/lib/api/types';

export const offlineStoresQk = {
  all: ['offline-stores'] as const,
  list: (q: OfflineStoreListQuery) => ['offline-stores', 'list', q] as const,
  detail: (id: string) => ['offline-stores', 'detail', id] as const,
};

/** The list keeps showing the last page while a new search loads, as the other lists do. */
export function useOfflineStores(q: OfflineStoreListQuery) {
  return useQuery({
    queryKey: offlineStoresQk.list(q),
    queryFn: ({ signal }) => platformApi.offlineStores.list(q, signal),
    placeholderData: keepPreviousData,
  });
}

export function useOfflineStore(id: string) {
  return useQuery({
    queryKey: offlineStoresQk.detail(id),
    queryFn: () => platformApi.offlineStores.get(id),
    enabled: Boolean(id),
  });
}
