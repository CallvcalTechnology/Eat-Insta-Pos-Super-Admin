'use client';

/**
 * Sales made with an influencer's code, and the commission each earns: the Sales & commission page
 * and an influencer's Sales tab. A sale refunded in Razorpay is marked here, which cancels its
 * commission while it is not yet paid out.
 */

import * as React from 'react';
import { Undo2 } from 'lucide-react';
import { ReasonDialog } from '@/components/admin/reason-dialog';
import { RecordLink } from '@/components/shell/record-link';
import { SaleStateBadge } from '@/components/status/badges';
import { RowMenu, RowMenuItem } from '@/components/ui/menu';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { rupees } from '@/lib/analytics/format';
import type { SaleRow } from '@/lib/api/types';
import { displayText, formatDate, formatDateTime } from '@/lib/format';
import { useRefundSale } from '@/lib/hooks/marketing';
import { APP_SHORT, percent } from '@/lib/marketing';

export function SalesTable({ rows, showInfluencer = false }: { rows: SaleRow[]; showInfluencer?: boolean }) {
  const refund = useRefundSale();
  const [refunding, setRefunding] = React.useState<SaleRow | null>(null);
  return (
    <>
      <Table>
        <THead>
          <tr>
            <TH>Date</TH>
            {showInfluencer ? <TH>Influencer</TH> : null}
            <TH>Buyer</TH>
            <TH align="right">Paid</TH>
            <TH align="right">Commission</TH>
            <TH>Status</TH>
            <TH className="w-12" align="right">
              <span className="sr-only">Actions</span>
            </TH>
          </tr>
        </THead>
        <tbody>
          {rows.map((s) => (
            <TR key={s.id}>
              <TD className="whitespace-nowrap text-[12px] text-fg-muted">
                {formatDateTime(s.createdAt)}
                <span className="block font-mono text-[11.5px] font-semibold text-fg">{s.couponCode}</span>
                {s.app ? <span className="block text-[11.5px]">{APP_SHORT[s.app]}</span> : null}
              </TD>
              {showInfluencer ? (
                <TD className="max-w-48">
                  <RecordLink href={`/influencers/${s.influencer.id}?tab=sales`} className="block truncate font-semibold">
                    {s.influencer.name}
                  </RecordLink>
                </TD>
              ) : null}
              <TD className="max-w-56">
                <RecordLink href={`/users/${s.buyer.id}?tab=plan`} className="block truncate font-semibold">
                  {displayText(s.buyer.name)}
                </RecordLink>
                <span className="block truncate text-[12px] text-fg-muted">{displayText(s.buyer.email)}</span>
              </TD>
              <TD align="right" className="tabular whitespace-nowrap">
                <span className="block font-semibold">{rupees(s.paidMinor)}</span>
                <span className="block text-[11.5px] text-fg-muted" title={`List price ${rupees(s.listPriceMinor)}`}>
                  {displayText(s.planName)} {s.period === 'YEAR' ? 'yearly' : s.period === 'LIFETIME' ? 'one-time' : 'monthly'} · {rupees(s.listPriceMinor)} −
                  {s.discountPercent === null ? '' : ` ${percent(s.discountPercent)}`} {rupees(s.discountMinor)}
                </span>
              </TD>
              <TD align="right" className="tabular whitespace-nowrap">
                <span className={s.state === 'VOID' ? 'block font-semibold text-fg-muted line-through' : 'block font-semibold'}>{rupees(s.commissionMinor)}</span>
                <span className="block text-[11.5px] text-fg-muted" title={`Worked out on the amount paid, without ${percent(s.gstPercent)} GST`}>
                  {percent(s.commissionPercent)} of {rupees(s.netMinor)}
                </span>
              </TD>
              <TD>
                <SaleStateBadge state={s.state} />
                {s.state === 'ON_HOLD' ? <span className="mt-0.5 block text-[11.5px] text-fg-muted">Payable {formatDate(s.payableFrom)}</span> : null}
                {s.state === 'VOID' && s.voidReason ? <span className="mt-0.5 block max-w-44 truncate text-[11.5px] text-fg-muted">{s.voidReason}</span> : null}
              </TD>
              <TD align="right">
                {s.state === 'ON_HOLD' || s.state === 'PAYABLE' ? (
                  <RowMenu label={`Actions for the sale with ${s.couponCode}`}>
                    <RowMenuItem danger onSelect={() => setRefunding(s)}>
                      <Undo2 /> Mark refunded
                    </RowMenuItem>
                  </RowMenu>
                ) : null}
              </TD>
            </TR>
          ))}
        </tbody>
      </Table>
      {refunding ? (
        <ReasonDialog
          eyebrow={refunding.couponCode}
          title="Mark refunded"
          placeholder="Refunded in Razorpay on …"
          confirmLabel="Mark refunded"
          loading={refund.isPending}
          onClose={() => setRefunding(null)}
          onConfirm={(reason) => refund.mutate({ id: refunding.id, reason }, { onSuccess: () => setRefunding(null) })}
        >
          <p>
            Use this after refunding {displayText(refunding.buyer.name)} in Razorpay. Their {rupees(refunding.commissionMinor)} commission to {refunding.influencer.name} is
            cancelled. Nothing is refunded from here.
          </p>
        </ReasonDialog>
      ) : null}
    </>
  );
}
