'use client';

/**
 * Our discount coupons (pos-backend D77), as a table in the Coupon codes frame. Each row can be
 * copied, edited, paused or resumed, archived or restored.
 */

import * as React from 'react';
import { Archive, Copy, Pause, Pencil, Play, RotateCcw } from 'lucide-react';
import { DiscountCouponStatusBadge } from '@/components/status/badges';
import { RowMenu, RowMenuItem, RowMenuSeparator } from '@/components/ui/menu';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { rupees } from '@/lib/analytics/format';
import type { DiscountCoupon } from '@/lib/api/types';
import { copyText } from '@/lib/clipboard';
import { discountText, windowText } from '@/lib/discount-coupons';
import { formatCount } from '@/lib/format';
import { useDiscountCouponAction } from '@/lib/hooks/subscriptions';

export function DiscountCouponTable({ rows, onEdit }: { rows: DiscountCoupon[]; onEdit: (c: DiscountCoupon) => void }) {
  const act = useDiscountCouponAction();
  return (
    <Table>
      <THead>
        <tr>
          <TH>Code</TH>
          <TH align="right">Discount</TH>
          <TH className="hidden lg:table-cell">Works</TH>
          <TH align="right">Uses</TH>
          <TH align="right" className="hidden xl:table-cell">Money taken</TH>
          <TH>Status</TH>
          <TH className="w-12" align="right">
            <span className="sr-only">Actions</span>
          </TH>
        </tr>
      </THead>
      <tbody>
        {rows.map((c) => {
          const usedUp = c.maxUses !== null && c.uses >= c.maxUses;
          return (
            <TR key={c.id} className={c.status === 'ARCHIVED' ? 'opacity-60' : undefined}>
              <TD className="max-w-64">
                <span className="block font-mono text-[13px] font-bold tracking-wide">{c.code}</span>
                <span className="block truncate text-[11.5px] text-fg-muted">{c.note ?? 'Discount coupon'}</span>
              </TD>
              <TD align="right" className="tabular whitespace-nowrap font-semibold">
                {discountText(c)}
              </TD>
              <TD className="hidden whitespace-nowrap text-[12px] text-fg-muted lg:table-cell">{windowText(c)}</TD>
              <TD align="right" className="tabular font-semibold">
                {formatCount(c.uses)}
                {c.maxUses !== null ? <span className="font-normal text-fg-muted"> / {formatCount(c.maxUses)}</span> : null}
                {usedUp && c.status !== 'ARCHIVED' ? <span className="block text-[11.5px] font-normal text-warning">Used up</span> : null}
              </TD>
              <TD align="right" className="tabular hidden xl:table-cell">
                {c.revenueMinor > 0 ? rupees(c.revenueMinor) : '—'}
              </TD>
              <TD>
                <DiscountCouponStatusBadge status={c.status} />
              </TD>
              <TD align="right">
                <RowMenu label={`Actions for ${c.code}`}>
                  <RowMenuItem onSelect={() => void copyText(c.code, 'Code')}>
                    <Copy /> Copy code
                  </RowMenuItem>
                  <RowMenuSeparator />
                  {c.status === 'ARCHIVED' ? (
                    <RowMenuItem onSelect={() => act.mutate({ id: c.id, action: 'restore' })}>
                      <RotateCcw /> Restore
                    </RowMenuItem>
                  ) : (
                    <>
                      <RowMenuItem onSelect={() => onEdit(c)}>
                        <Pencil /> Edit coupon
                      </RowMenuItem>
                      {c.status === 'PAUSED' ? (
                        <RowMenuItem onSelect={() => act.mutate({ id: c.id, action: 'resume' })}>
                          <Play /> Resume
                        </RowMenuItem>
                      ) : (
                        <RowMenuItem onSelect={() => act.mutate({ id: c.id, action: 'pause' })}>
                          <Pause /> Pause
                        </RowMenuItem>
                      )}
                      <RowMenuItem danger onSelect={() => act.mutate({ id: c.id, action: 'archive' })}>
                        <Archive /> Archive
                      </RowMenuItem>
                    </>
                  )}
                </RowMenu>
              </TD>
            </TR>
          );
        })}
      </tbody>
    </Table>
  );
}
