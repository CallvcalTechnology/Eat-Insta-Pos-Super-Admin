'use client';

// Installs: every phone that checked in with an activation key, latest
// check-in first. The frame is ListPage (pos-business's Menu frame).

import * as React from 'react';
import { ListPage } from '@/components/frame/list-page';
import { InstallsTable } from '@/components/installs/installs-table';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { useDebounced } from '@/lib/hooks/debounce';
import { useInstalls, useVerifiedInstalls } from '@/lib/hooks/installs';

type VerifiedFilter = 'all' | 'verified' | 'none';
const LIMIT = 50;

export default function InstallsPage() {
  const [search, setSearchState] = React.useState('');
  const [verified, setVerifiedState] = React.useState<VerifiedFilter>('all');
  const [page, setPage] = React.useState(1);
  const q = useDebounced(search).trim();

  const setSearch = React.useCallback((v: string) => {
    setSearchState(v);
    setPage(1);
  }, []);
  const setVerified = React.useCallback((v: VerifiedFilter) => {
    setVerifiedState(v);
    setPage(1);
  }, []);

  const both = verified === 'verified';
  const one = useInstalls(
    { q: q || undefined, verification: verified === 'none' ? 'NONE' : undefined, page, limit: LIMIT },
    !both,
  );
  const merged = useVerifiedInstalls({ q: q || undefined }, both);
  const query = both ? merged : one;

  // "Verified" arrives as one merged list; it is paged here.
  const all = query.data?.items ?? [];
  const rows = both ? all.slice((page - 1) * LIMIT, page * LIMIT) : all;
  const total = both ? all.length : (query.data?.total ?? 0);

  return (
    <ListPage
      title="Installs"
      subtitle="Every phone that checked in with an activation key."
      search={{ value: search, onChange: setSearch, placeholder: 'Search installs…', label: 'Search installs' }}
      filters={
        <Segmented
          aria-label="Verification"
          value={verified}
          onChange={setVerified}
          options={[
            { value: 'all', label: 'All' },
            { value: 'verified', label: 'Verified' },
            { value: 'none', label: 'Not verified' },
          ]}
        />
      }
      query={query}
      isEmpty={rows.length === 0}
      empty={
        q
          ? {
              title: `No installs match “${q}”`,
              description: 'Search by restaurant, owner phone, verified phone or email, key, or install ID.',
              action: (
                <Button size="sm" onClick={() => setSearch('')}>
                  Clear search
                </Button>
              ),
            }
          : verified === 'verified'
            ? { title: 'No verified installs' }
            : verified === 'none'
              ? { title: 'Every install is verified' }
              : {
                  title: 'No installs yet',
                  description: 'An install appears here after its first check-in with an activation key.',
                }
      }
      pagination={{ page, limit: LIMIT, total, onPage: setPage }}
    >
      <InstallsTable installs={rows} />
    </ListPage>
  );
}
