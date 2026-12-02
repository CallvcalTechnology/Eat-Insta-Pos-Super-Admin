'use client';

// Installs: every phone that checked in with an activation key, latest
// check-in first. The frame is ListPage.

import * as React from 'react';
import { ListPage } from '@/components/frame/list-page';
import { InstallsTable } from '@/components/installs/installs-table';
import { Button } from '@/components/ui/button';
import { useInstalls, useVerifiedInstalls } from '@/lib/hooks/installs';
import { useListState } from '@/lib/hooks/list-state';

type VerifiedFilter = 'all' | 'verified' | 'none';

export default function InstallsPage() {
  const list = useListState();
  const { q, page, limit } = list;
  const [verified, setVerified] = React.useState<VerifiedFilter>('all');

  const both = verified === 'verified';
  const one = useInstalls(
    { q, verification: verified === 'none' ? 'NONE' : undefined, page, limit },
    !both,
  );
  const merged = useVerifiedInstalls({ q }, both);
  const query = both ? merged : one;

  // "Verified" arrives as one merged list; it is paged here.
  const all = query.data?.items ?? [];
  const rows = both ? all.slice((page - 1) * limit, page * limit) : all;
  const total = both ? all.length : (query.data?.total ?? 0);

  return (
    <ListPage
      title="Installs"
      subtitle="Every phone that checked in with an activation key."
      search={{ value: list.search, onChange: list.setSearch, placeholder: 'Search installs…', label: 'Search installs' }}
      filters={[
        {
          label: 'Verification',
          value: verified,
          none: 'all',
          onChange: list.refilter(setVerified),
          options: [
            { value: 'all', label: 'All' },
            { value: 'verified', label: 'Verified' },
            { value: 'none', label: 'Not verified' },
          ],
        },
      ]}
      query={query}
      isEmpty={rows.length === 0}
      empty={
        q
          ? {
              title: `No installs match “${q}”`,
              description: 'Search by store, owner phone, verified phone or email, key, or install ID.',
              action: (
                <Button size="sm" onClick={() => list.setSearch('')}>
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
      pagination={list.pagination(total)}
    >
      <InstallsTable installs={rows} />
    </ListPage>
  );
}
