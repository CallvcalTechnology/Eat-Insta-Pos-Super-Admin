// From eatinsta-insights 830a345 (src/components/analytics/sections/staff.tsx); keep in step.
'use client';

/**
 * Staff: who billed and who served (EATINSTA_M2A_INSIGHTS_PLAN I3, D5 `Staff`).
 * Billers are the counting version's actor; waiters the order's waiter. A
 * removed member keeps their name; one whose row never arrived is "Unknown"
 * (the server's words, and ours for an empty name). Names go through displayText.
 */

import * as React from 'react';
import { NoneRow } from '@/components/analytics/reason-table';
import { SectionCard } from '@/components/frame/detail-page';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { displayText } from '@/lib/analytics/display';
import { count, rupees } from '@/lib/analytics/format';
import type { Staff } from '@/lib/analytics/types';

export function StaffSection({ answer }: { answer: Staff }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <SectionCard title="Billers" flush>
        <Table>
          <THead>
            <tr>
              <TH>Name</TH>
              <TH>Role</TH>
              <TH align="right">Bills</TH>
              <TH align="right">Sales</TH>
            </tr>
          </THead>
          <tbody>
            {answer.billers.length === 0 ? (
              <NoneRow columns={4} />
            ) : (
              answer.billers.map((b, i) => (
                <TR key={`${b.memberId ?? ''}\u0000${i}`}>
                  <TD className="font-medium">{displayText(b.name, 'Unknown')}</TD>
                  <TD className="text-fg-muted">{displayText(b.roleTitle)}</TD>
                  <TD align="right" className="tabular">{count(b.bills)}</TD>
                  <TD align="right" className="tabular">{rupees(b.billedMinor)}</TD>
                </TR>
              ))
            )}
          </tbody>
        </Table>
      </SectionCard>

      <SectionCard title="Waiters" flush>
        <Table>
          <THead>
            <tr>
              <TH>Name</TH>
              <TH align="right">Orders</TH>
              <TH align="right">Sales</TH>
              <TH align="right">Guests</TH>
            </tr>
          </THead>
          <tbody>
            {answer.waiters.length === 0 ? (
              <NoneRow columns={4} />
            ) : (
              answer.waiters.map((w, i) => (
                <TR key={`${w.memberId ?? ''}\u0000${i}`}>
                  <TD className="font-medium">{displayText(w.name, 'Unknown')}</TD>
                  <TD align="right" className="tabular">{count(w.orders)}</TD>
                  <TD align="right" className="tabular">{rupees(w.billedMinor)}</TD>
                  <TD align="right" className="tabular">{count(w.guests)}</TD>
                </TR>
              ))
            )}
          </tbody>
        </Table>
      </SectionCard>
    </div>
  );
}
