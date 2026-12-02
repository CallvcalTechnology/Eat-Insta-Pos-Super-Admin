'use client';

// Stores: every store whose phone sends its sales to Eatinsta (M2a), latest
// upload first. The frame is ListPage, as on
// Installs and Activation keys; this page only fills it. The route keeps the
// code name "restaurants"; every word on screen says "store" (answer (a)).

import * as React from 'react';
import { ListPage } from '@/components/frame/list-page';
import { RestaurantsTable } from '@/components/restaurants/restaurants-table';
import { Button } from '@/components/ui/button';
import { useListState } from '@/lib/hooks/list-state';
import { useRestaurants } from '@/lib/hooks/restaurants';
import type { SyncRestaurantStatus } from '@/lib/api/types';

type StatusFilter = 'all' | SyncRestaurantStatus;

export default function RestaurantsPage() {
  const list = useListState();
  const { q } = list;
  const [status, setStatus] = React.useState<StatusFilter>('all');

  const query = useRestaurants({ q, status: status === 'all' ? undefined : status, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];

  return (
    <ListPage
      title="Stores"
      subtitle="Stores whose phone sends its sales to Eatinsta."
      search={{ value: list.search, onChange: list.setSearch, placeholder: 'Search stores…', label: 'Search stores' }}
      filters={[
        {
          label: 'Status',
          value: status,
          none: 'all',
          onChange: list.refilter(setStatus),
          options: [
            { value: 'all', label: 'All' },
            { value: 'ACTIVE', label: 'Active' },
            { value: 'ERASED', label: 'Erased' },
          ],
        },
      ]}
      query={query}
      isEmpty={rows.length === 0}
      empty={
        q
          ? {
              title: `No stores match “${q}”`,
              description: 'Search by store name, owner phone or email, or the start of the store ID.',
              action: (
                <Button size="sm" onClick={() => list.setSearch('')}>
                  Clear search
                </Button>
              ),
            }
          : status === 'ACTIVE'
            ? { title: 'No active stores' }
            : status === 'ERASED'
              ? { title: 'No erased stores' }
              : {
                  title: 'No stores yet',
                  description: 'A store appears here after its phone first sends sales.',
                }
      }
      pagination={list.pagination(query.data?.total ?? 0)}
    >
      <RestaurantsTable restaurants={rows} />
    </ListPage>
  );
}
