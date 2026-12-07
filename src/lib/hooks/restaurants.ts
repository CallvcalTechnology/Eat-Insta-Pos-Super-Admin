'use client';

// React Query hooks for stores (M2a W1). Query keys start with 'restaurants',
// so an erase or a revoke refreshes every list and page that shows the store.
// An install's page shows its store's status, so they refresh installs too.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { platformApi } from '@/lib/api/endpoints';
import type { RestaurantDetail } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { offlineStoresQk } from '@/lib/hooks/offline-stores';
import { restaurantSalesQk } from '@/lib/hooks/restaurant-sales';

export const restaurantsQk = {
  all: ['restaurants'] as const,
  detail: (id: string) => ['restaurants', 'detail', id] as const,
};

export function useRestaurant(id: string) {
  return useQuery({
    queryKey: restaurantsQk.detail(id),
    queryFn: () => platformApi.restaurants.get(id),
    enabled: Boolean(id),
  });
}

function useStoreChanged() {
  const qc = useQueryClient();
  return (store: RestaurantDetail) => {
    qc.setQueryData(restaurantsQk.detail(store.id), store);
    void qc.invalidateQueries({ queryKey: ['restaurants', 'list'] });
    void qc.invalidateQueries({ queryKey: restaurantSalesQk.store(store.id) });
    void qc.invalidateQueries({ queryKey: ['installs'] });
    void qc.invalidateQueries({ queryKey: offlineStoresQk.all });
  };
}

export function useEraseRestaurant() {
  const changed = useStoreChanged();
  return useMutation({
    mutationFn: (id: string) => platformApi.restaurants.erase(id),
    onSuccess: (store) => {
      changed(store);
      toast.success('Sales data erased');
    },
    onError: (e) => toast.error(describeError(e)),
  });
}

export function useRevokeDevice() {
  const changed = useStoreChanged();
  return useMutation({
    mutationFn: ({ restaurantId, syncDeviceId }: { restaurantId: string; syncDeviceId: string }) =>
      platformApi.restaurants.revokeDevice(restaurantId, syncDeviceId),
    onSuccess: (store) => {
      changed(store);
      toast.success('Phone revoked');
    },
    onError: (e) => toast.error(describeError(e)),
  });
}
