// From eatinsta-insights 830a345 (src/components/analytics/sections/orders.tsx); keep in step.
'use client';

/**
 * Orders: how the period's bills were ordered (EATINSTA_M2A_INSIGHTS_PLAN I3,
 * D5 `Orders`): a tile per order type (bills and share, against the previous
 * period), the dine-in card (orders, guests, sales per guest), and the tables,
 * in the server's order. Table and area names come from the phone, through
 * displayText; a name that never arrived reads "Unknown".
 */

import * as React from 'react';
import { orderTypeLabel } from '@/components/analytics/labels';
import { NoneRow } from '@/components/analytics/reason-table';
import { StatRow, StatTile } from '@/components/analytics/stat-tile';
import { Facts, SectionCard } from '@/components/frame/detail-page';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { displayText } from '@/lib/analytics/display';
import { changeOf, count, rupees, rupeesWhole, shareOf } from '@/lib/analytics/format';
import type { Orders } from '@/lib/analytics/types';

export function OrdersSection({ answer }: { answer: Orders }) {
  const totalBills = answer.types.reduce((sum, t) => sum + t.bills, 0);

  return (
    <div className="space-y-4">
      <StatRow columns={3}>
        {answer.types.map((t) => (
          <StatTile
            key={t.type}
            label={orderTypeLabel(t.type)}
            value={count(t.bills)}
            change={changeOf(t.bills, t.previousBills)}
            hint={`${shareOf(t.bills, totalBills)} of bills · ${rupeesWhole(t.billedMinor)}`}
          />
        ))}
      </StatRow>

      <SectionCard title="Dine in">
        <Facts
          rows={[
            { label: 'Orders', value: count(answer.dineIn.orders) },
            { label: 'Guests', value: count(answer.dineIn.guests) },
            { label: 'Sales', value: rupees(answer.dineIn.billedMinor) },
            { label: 'Sales per guest', value: rupees(answer.dineIn.perGuestMinor) },
          ]}
        />
      </SectionCard>

      <SectionCard title="Tables" flush>
        <Table>
          <THead>
            <tr>
              <TH>Table</TH>
              <TH>Area</TH>
              <TH align="right">Bills</TH>
              <TH align="right">Sales</TH>
              <TH align="right">Guests</TH>
            </tr>
          </THead>
          <tbody>
            {answer.tables.length === 0 ? (
              <NoneRow columns={5}>No table orders in this period</NoneRow>
            ) : (
              answer.tables.map((t, i) => (
                <TR key={`${t.tableId}\u0000${i}`}>
                  <TD className="font-medium">{displayText(t.name, 'Unknown')}</TD>
                  <TD className="text-fg-muted">{displayText(t.areaName, 'Unknown')}</TD>
                  <TD align="right" className="tabular">{count(t.bills)}</TD>
                  <TD align="right" className="tabular">{rupees(t.billedMinor)}</TD>
                  <TD align="right" className="tabular">{count(t.guests)}</TD>
                </TR>
              ))
            )}
          </tbody>
        </Table>
      </SectionCard>
    </div>
  );
}
