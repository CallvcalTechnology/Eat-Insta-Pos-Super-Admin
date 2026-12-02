// From eatinsta-insights 830a345 (src/components/analytics/sections/items.tsx); keep in step.
'use client';

/**
 * Items: what sold, by item and by category (EATINSTA_M2A_INSIGHTS_PLAN I2, D5
 * `Items`). One card; its toolbar holds the Items | Categories switch, as
 * pos-business's Menu card holds its Active | Archived one. The tables are
 * pos-business's Table, edge to edge in the card, in the SERVER's order (the
 * UI never sorts money). The last row gives the totals. Every name a phone
 * sent goes through displayText.
 */

import * as React from 'react';
import { SectionCard } from '@/components/frame/detail-page';
import { EmptyState } from '@/components/ui/states';
import { Segmented } from '@/components/ui/segmented';
import { TotalRow } from '@/components/analytics/total-row';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { displayText } from '@/lib/analytics/display';
import { count, rupees, shareOf } from '@/lib/analytics/format';
import type { Items } from '@/lib/analytics/types';

type View = 'items' | 'categories';

const VIEWS = [
  { value: 'items' as const, label: 'Items' },
  { value: 'categories' as const, label: 'Categories' },
];

export function ItemsSection({ answer, title = 'Items' }: { answer: Items; title?: string }) {
  const [view, setView] = React.useState<View>('items');
  const rows = view === 'items' ? answer.items : answer.categories;

  return (
    <SectionCard
      title={title}
      flush
      actions={<Segmented aria-label="Show" value={view} onChange={setView} options={VIEWS} />}
    >
      {rows.length === 0 ? (
        <EmptyState title="Nothing sold in this period" />
      ) : view === 'items' ? (
        <Table>
          <THead>
            <tr>
              <TH>Item</TH>
              <TH>Category</TH>
              <TH align="right">Qty</TH>
              <TH align="right">Sales</TH>
              <TH align="right">Share</TH>
            </tr>
          </THead>
          <tbody>
            {answer.items.map((it, i) => (
              // An item whose order line never arrived has itemId "" (B2): the index keeps keys unique.
              <TR key={`${it.itemId}\u0000${i}`}>
                <TD className="font-medium">{displayText(it.name, 'Unknown')}</TD>
                <TD className="text-fg-muted">{displayText(it.categoryName, 'Unknown')}</TD>
                <TD align="right" className="tabular">{count(it.qty)}</TD>
                <TD align="right" className="tabular">{rupees(it.amountMinor)}</TD>
                <TD align="right" className="tabular text-fg-muted">{shareOf(it.amountMinor, answer.totalAmountMinor)}</TD>
              </TR>
            ))}
            <TotalRow cells={['', count(answer.totalQty), rupees(answer.totalAmountMinor), '']} />
          </tbody>
        </Table>
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Category</TH>
              <TH align="right">Qty</TH>
              <TH align="right">Sales</TH>
              <TH align="right">Share</TH>
            </tr>
          </THead>
          <tbody>
            {answer.categories.map((c, i) => (
              <TR key={`${c.name}\u0000${i}`}>
                <TD className="font-medium">{displayText(c.name, 'Unknown')}</TD>
                <TD align="right" className="tabular">{count(c.qty)}</TD>
                <TD align="right" className="tabular">{rupees(c.amountMinor)}</TD>
                <TD align="right" className="tabular text-fg-muted">{shareOf(c.amountMinor, answer.totalAmountMinor)}</TD>
              </TR>
            ))}
            <TotalRow cells={[count(answer.totalQty), rupees(answer.totalAmountMinor), '']} />
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}
