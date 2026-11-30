'use client';

// Stores: every store whose phone sends its sales to Eatinsta (M2a), latest
// upload first. The frame is ListPage (pos-business's Menu frame), as on
// Installs and Activation keys; this page only fills it. The route keeps the
// code name "restaurants"; every word on screen says "store" (answer (a)).

import * as React from 'react';
import { ListPage } from '@/components/frame/list-page';
import { RestaurantsTable } from '@/components/restaurants/restaurants-table';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { useDebounced } from '@/lib/hooks/debounce';
import { useRestaurants } from '@/lib/hooks/restaurants';
import type { SyncRestaurantStatus } from '@/lib/api/types';

type StatusFilter = 'all' | SyncRestaurantStatus;
const LIMIT = 50;

export default function RestaurantsPage() {
  const [search, setSearchState] = React.useState('');
  const [status, setStatusState] = React.useState<StatusFilter>('all');
  const [page, setPage] = React.useState(1);
  const q = useDebounced(search).trim();

  // A filter change returns to page 1 (in the setters, as the other lists do).
  const setSearch = React.useCallback((v: string) => {
    setSearchState(v);
    setPage(1);
  }, []);
  const setStatus = React.useCallback((v: StatusFilter) => {
    setStatusState(v);
    setPage(1);
  }, []);

  const query = useRestaurants({ q: q || undefined, status: status === 'all' ? undefined : status, page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <ListPage
      title="Stores"
      subtitle="Stores whose phone sends its sales to Eatinsta."
      search={{ value: search, onChange: setSearch, placeholder: 'Search stores…', label: 'Search stores' }}
      filters={
        <Segmented
          aria-label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'All' },
            { value: 'ACTIVE', label: 'Active' },
            { value: 'ERASED', label: 'Erased' },
          ]}
        />
      }
      query={query}
      isEmpty={rows.length === 0}
      empty={
        q
          ? {
              title: `No stores match “${q}”`,
              description: 'Search by store name, owner phone or email, or the start of the store ID.',
              action: (
                <Button size="sm" onClick={() => setSearch('')}>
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
      pagination={{ page, limit: LIMIT, total: query.data?.total ?? 0, onPage: setPage }}
    >
      <RestaurantsTable restaurants={rows} />
    </ListPage>
  );
}
