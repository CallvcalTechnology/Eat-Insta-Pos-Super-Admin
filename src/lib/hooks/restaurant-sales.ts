'use client';

// One section of a store's analytics, for a period (M2a W2): the platform
// route's answer, which is Insights' answer for the same store and period.
// The key starts with 'restaurants', beside the store's own queries, so an
// erase or a revoke refreshes it too.

import { useQuery } from '@tanstack/react-query';
import { platformApi } from '@/lib/api/endpoints';
import type { Period, Section, SectionAnswer } from '@/lib/analytics/types';

export const restaurantSalesQk = {
  store: (id: string) => ['restaurants', 'sales', id] as const,
  section: (id: string, section: Section, period: Period) => ['restaurants', 'sales', id, section, period] as const,
};

/** `enabled` is false for an erased store: the server holds no sales for it. */
export function useRestaurantSales<S extends Section>(id: string, section: S, period: Period, enabled: boolean) {
  return useQuery<SectionAnswer<S>>({
    queryKey: restaurantSalesQk.section(id, section, period),
    queryFn: ({ signal }) => platformApi.restaurants.analytics(id, section, period, signal),
    enabled: enabled && Boolean(id),
  });
}
