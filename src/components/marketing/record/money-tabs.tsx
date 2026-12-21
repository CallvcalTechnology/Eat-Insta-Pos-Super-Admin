'use client';

// An influencer's record, Sales and Payouts tabs: their own rows, paged on the server.

import * as React from 'react';
import { Wallet } from 'lucide-react';
import { SectionCard } from '@/components/frame/detail-page';
import { Pagination } from '@/components/frame/pagination';
import { PayoutDialog } from '@/components/marketing/payout-dialog';
import { PayoutsTable } from '@/components/marketing/payouts-table';
import { SalesTable } from '@/components/marketing/sales-table';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { rupees } from '@/lib/analytics/format';
import type { InfluencerDetail } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { useAffiliateSales, useInfluencerWallet, usePayouts } from '@/lib/hooks/marketing';

const LIMIT = 25;

/** The card's body: a state, or the table and its pager. */
function Body<T>({
  query,
  empty,
  table,
  page,
  onPage,
}: {
  query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown; data?: { items: T[]; total: number } };
  empty: string;
  table: (rows: T[]) => React.ReactNode;
  page: number;
  onPage: (p: number) => void;
}) {
  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />;
  if (!query.data || query.data.items.length === 0) return <EmptyState title={empty} />;
  return (
    <>
      {table(query.data.items)}
      {query.data.total > LIMIT ? <Pagination page={page} limit={LIMIT} total={query.data.total} onPage={onPage} /> : null}
    </>
  );
}

export function SalesTab({ influencer: i }: { influencer: InfluencerDetail }) {
  const [page, setPage] = React.useState(1);
  const query = useAffiliateSales({ influencerId: i.id, page, limit: LIMIT });
  return (
    <SectionCard title="Sales with their codes" flush>
      <Body query={query} empty="No sales with their codes yet" table={(rows) => <SalesTable rows={rows} />} page={page} onPage={setPage} />
    </SectionCard>
  );
}

export function PayoutsTab({ influencer: i }: { influencer: InfluencerDetail }) {
  const [page, setPage] = React.useState(1);
  const [paying, setPaying] = React.useState(false);
  const query = usePayouts({ influencerId: i.id, page, limit: LIMIT });
  // Payable sales plus wallet adjustments waiting for a payout.
  const wallet = useInfluencerWallet(i.id, 1);
  const payable = wallet.data?.summary.payableMinor ?? i.commission.PAYABLE.commissionMinor;
  return (
    <>
      <SectionCard
        title="Payouts"
        flush
        actions={
          <Button size="sm" variant={payable > 0 ? 'primary' : 'secondary'} disabled={payable <= 0} onClick={() => setPaying(true)}>
            <Wallet /> {payable > 0 ? `Record payout · ${rupees(payable)}` : 'Nothing payable yet'}
          </Button>
        }
      >
        <Body query={query} empty="No payouts yet" table={(rows) => <PayoutsTable rows={rows} />} page={page} onPage={setPage} />
      </SectionCard>
      {paying ? <PayoutDialog influencerId={i.id} onClose={() => setPaying(false)} /> : null}
    </>
  );
}
