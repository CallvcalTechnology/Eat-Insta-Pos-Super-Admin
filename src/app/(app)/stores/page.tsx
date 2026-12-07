'use client';

// Offline store management (owner, 2026-12-07): every store the Eatinsta IQ app
// reported, verified or not, sending its sales or not, latest seen first. The
// frame is ListPage, as on every list; search, filters and paging run on the server.

import * as React from 'react';
import { ListPage } from '@/components/frame/list-page';
import { OfflineStoresTable } from '@/components/stores/offline-stores-table';
import { Button } from '@/components/ui/button';
import { useListState } from '@/lib/hooks/list-state';
import { useOfflineStores } from '@/lib/hooks/offline-stores';

type YesNo = 'all' | 'yes' | 'no';
const asFilter = (v: YesNo): boolean | undefined => (v === 'all' ? undefined : v === 'yes');

export default function StoresPage() {
  const list = useListState();
  const { q } = list;
  const [verified, setVerified] = React.useState<YesNo>('all');
  const [upload, setUpload] = React.useState<YesNo>('all');

  const query = useOfflineStores({
    q,
    verified: asFilter(verified),
    online: asFilter(upload),
    page: list.page,
    limit: list.limit,
  });
  const rows = query.data?.items ?? [];
  const narrowed = Boolean(q) || verified !== 'all' || upload !== 'all';

  return (
    <ListPage
      title="Stores"
      subtitle="Every store the Eatinsta IQ app reported."
      search={{ value: list.search, onChange: list.setSearch, placeholder: 'Search stores…', label: 'Search stores' }}
      filters={[
        {
          label: 'Verified',
          value: verified,
          none: 'all',
          onChange: list.refilter(setVerified),
          options: [
            { value: 'all', label: 'All' },
            { value: 'yes', label: 'Verified' },
            { value: 'no', label: 'Not verified' },
          ],
        },
        {
          label: 'Sales upload',
          value: upload,
          none: 'all',
          onChange: list.refilter(setUpload),
          options: [
            { value: 'all', label: 'All' },
            { value: 'yes', label: 'On' },
            { value: 'no', label: 'Off' },
          ],
        },
      ]}
      query={query}
      isEmpty={rows.length === 0}
      empty={
        narrowed
          ? {
              title: q ? `No stores match “${q}”` : 'No stores match',
              description: 'Search by store name, owner name or email, key or contact number.',
              action: q ? (
                <Button size="sm" onClick={() => list.setSearch('')}>
                  Clear search
                </Button>
              ) : undefined,
            }
          : {
              title: 'No stores yet',
              description: 'A store appears here after the Eatinsta IQ app first checks in with it.',
            }
      }
      pagination={list.pagination(query.data?.total ?? 0)}
    >
      <OfflineStoresTable stores={rows} />
    </ListPage>
  );
}
