'use client';

/** Payouts to influencers: the Payouts page and an influencer's Payouts tab. A mistaken one is cancelled, which makes its sales payable again. */

import * as React from 'react';
import { XCircle } from 'lucide-react';
import { ReasonDialog } from '@/components/admin/reason-dialog';
import { RecordLink } from '@/components/shell/record-link';
import { PayoutStatusBadge } from '@/components/status/badges';
import { RowMenu, RowMenuItem } from '@/components/ui/menu';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { rupees } from '@/lib/analytics/format';
import type { PayoutRow } from '@/lib/api/types';
import { formatCount, formatDate } from '@/lib/format';
import { useCancelPayout } from '@/lib/hooks/marketing';

export function PayoutsTable({ rows, showInfluencer = false }: { rows: PayoutRow[]; showInfluencer?: boolean }) {
  const cancel = useCancelPayout();
  const [cancelling, setCancelling] = React.useState<PayoutRow | null>(null);
  return (
    <>
      <Table>
        <THead>
          <tr>
            <TH>Paid on</TH>
            {showInfluencer ? <TH>Influencer</TH> : null}
            <TH align="right" className="hidden lg:table-cell">Sales</TH>
            <TH align="right">Commission</TH>
            <TH align="right" className="hidden xl:table-cell">GST</TH>
            <TH align="right" className="hidden xl:table-cell">TDS</TH>
            <TH align="right">Paid</TH>
            <TH className="hidden lg:table-cell">Reference</TH>
            <TH>Status</TH>
            <TH className="w-12" align="right">
              <span className="sr-only">Actions</span>
            </TH>
          </tr>
        </THead>
        <tbody>
          {rows.map((p) => (
            <TR key={p.id} className={p.cancelledAt ? 'opacity-60' : undefined}>
              <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatDate(p.paidOn)}</TD>
              {showInfluencer ? (
                <TD className="max-w-52">
                  <RecordLink href={`/influencers/${p.influencer.id}?tab=payouts`} className="block truncate font-semibold">
                    {p.influencer.name}
                  </RecordLink>
                </TD>
              ) : null}
              <TD align="right" className="tabular hidden lg:table-cell">
                {p.cancelledAt ? '—' : formatCount(p.saleCount)}
              </TD>
              <TD align="right" className="tabular">
                {rupees(p.commissionMinor)}
              </TD>
              <TD align="right" className="tabular hidden xl:table-cell">
                {p.gstMinor > 0 ? `+${rupees(p.gstMinor)}` : '—'}
              </TD>
              <TD align="right" className="tabular hidden xl:table-cell">
                {p.tdsMinor > 0 ? `−${rupees(p.tdsMinor)}` : '—'}
              </TD>
              <TD align="right" className="tabular font-semibold">
                {rupees(p.paidMinor)}
              </TD>
              <TD className="hidden max-w-48 lg:table-cell">
                <span className="block truncate font-mono text-[12px]">{p.reference}</span>
                <span className="block truncate text-[11.5px] text-fg-muted">
                  {[p.method === 'UPI' ? 'UPI' : p.method === 'BANK' ? 'Bank transfer' : null, p.invoiceNo ? `Invoice ${p.invoiceNo}` : null].filter(Boolean).join(' · ') || '—'}
                </span>
              </TD>
              <TD>
                <PayoutStatusBadge cancelledAt={p.cancelledAt} />
                {p.cancelReason ? <span className="mt-0.5 block max-w-40 truncate text-[11.5px] text-fg-muted">{p.cancelReason}</span> : null}
              </TD>
              <TD align="right">
                {p.cancelledAt ? null : (
                  <RowMenu label={`Actions for the payout ${p.reference}`}>
                    <RowMenuItem danger onSelect={() => setCancelling(p)}>
                      <XCircle /> Cancel payout
                    </RowMenuItem>
                  </RowMenu>
                )}
              </TD>
            </TR>
          ))}
        </tbody>
      </Table>
      {cancelling ? (
        <ReasonDialog
          eyebrow={cancelling.influencer.name}
          title="Cancel payout"
          placeholder="Recorded twice / wrong amount …"
          confirmLabel="Cancel payout"
          loading={cancel.isPending}
          onClose={() => setCancelling(null)}
          onConfirm={(reason) => cancel.mutate({ id: cancelling.id, reason }, { onSuccess: () => setCancelling(null) })}
        >
          <p>
            For a payout recorded by mistake. Its {formatCount(cancelling.saleCount)} sales become payable again. Money already sent ({rupees(cancelling.paidMinor)}, {cancelling.reference}) is not taken back from
            here.
          </p>
        </ReasonDialog>
      ) : null}
    </>
  );
}
