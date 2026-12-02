// From eatinsta-insights 830a345 (src/components/analytics/sections/adjustments.tsx); keep in step.
'use client';

/**
 * Discounts & voids (EATINSTA_M2A_INSIGHTS_PLAN I3, D5 `Adjustments`): a tile
 * each for discounts, voided bills, refunds, cancelled orders and cancelled
 * items; the reasons behind each; and the cancelled items. Cancellations are
 * valued "at menu price": before discount and charges, with tax as priced
 * (m16). "No reason given" is listed as a reason.
 */

import * as React from 'react';
import { NoneRow, ReasonTable } from '@/components/analytics/reason-table';
import { StatRow, StatTile } from '@/components/analytics/stat-tile';
import { SectionCard } from '@/components/frame/detail-page';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { displayText } from '@/lib/analytics/display';
import { changeOf, count, plural, rupees, rupeesWhole } from '@/lib/analytics/format';
import type { Adjustments } from '@/lib/analytics/types';

export const AT_MENU_PRICE = 'at menu price';

export function AdjustmentsSection({ answer }: { answer: Adjustments }) {
  const { discounts, voids, refunds, orderCancels, lineCancels } = answer;

  return (
    <div className="space-y-4">
      <StatRow columns={5}>
        <StatTile
          label="Discounts"
          value={rupeesWhole(discounts.amountMinor)}
          change={changeOf(discounts.amountMinor, discounts.previousAmountMinor)}
          hint={`On ${plural(discounts.bills, 'bill', 'bills')}`}
          upIsGood={false}
        />
        <StatTile label="Voided bills" value={rupeesWhole(voids.amountMinor)} hint={plural(voids.bills, 'bill', 'bills')} />
        <StatTile label="Refunds" value={rupeesWhole(refunds.amountMinor)} hint={plural(refunds.notes, 'note', 'notes')} />
        <StatTile
          label="Cancelled orders"
          value={rupeesWhole(orderCancels.valueMinor)}
          hint={`${plural(orderCancels.orders, 'order', 'orders')}, ${AT_MENU_PRICE}`}
        />
        <StatTile
          label="Cancelled items"
          value={rupeesWhole(lineCancels.valueMinor)}
          hint={`${plural(lineCancels.qty, 'item', 'items')}, ${AT_MENU_PRICE}`}
        />
      </StatRow>

      <div className="grid gap-4 xl:grid-cols-2">
        <ReasonTable title="Voided bills" reasons={voids.reasons} />
        <ReasonTable title="Refunds" reasons={refunds.reasons} />
        <ReasonTable title="Cancelled orders" reasons={orderCancels.reasons} valueHeader={`Value ${AT_MENU_PRICE}`} />
        <ReasonTable title="Cancelled items" reasons={lineCancels.reasons} valueHeader={`Value ${AT_MENU_PRICE}`} />
      </div>

      <SectionCard title="Items cancelled" flush>
        <Table>
          <THead>
            <tr>
              <TH>Item</TH>
              <TH align="right">Qty</TH>
              <TH align="right">{`Value ${AT_MENU_PRICE}`}</TH>
            </tr>
          </THead>
          <tbody>
            {lineCancels.items.length === 0 ? (
              <NoneRow columns={3} />
            ) : (
              lineCancels.items.map((it, i) => (
                <TR key={`${it.name}\u0000${i}`}>
                  <TD className="font-medium">{displayText(it.name, 'Unknown')}</TD>
                  <TD align="right" className="tabular">{count(it.qty)}</TD>
                  <TD align="right" className="tabular">{rupees(it.valueMinor)}</TD>
                </TR>
              ))
            )}
          </tbody>
        </Table>
      </SectionCard>
    </div>
  );
}
