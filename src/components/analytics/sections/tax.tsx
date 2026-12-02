// From eatinsta-insights 830a345 (src/components/analytics/sections/tax.tsx); keep in step.
'use client';

/**
 * Tax: a GST summary for the period (EATINSTA_M2A_INSIGHTS_PLAN I3, D5 `Tax`):
 * documents, tax by rate and component, HSN/SAC, charges (with the service
 * charge's accepted and declined), round-off and credit notes. Each table
 * totals its own figures, so the documents' tax can be read against the
 * components'. One footnote says what it is not.
 */

import * as React from 'react';
import { chargeLabel, documentTypeLabel, sectionLabel, taxComponentLabel } from '@/components/analytics/labels';
import { NoneRow } from '@/components/analytics/reason-table';
import { TotalRow } from '@/components/analytics/total-row';
import { SectionCard } from '@/components/frame/detail-page';
import { CardFooter } from '@/components/ui/card';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { displayText } from '@/lib/analytics/display';
import { count, rateThousandths, rupees } from '@/lib/analytics/format';
import type { Tax } from '@/lib/analytics/types';

export const TAX_FOOTNOTE =
  "A guide for your accountant, not a GST return. Buyers' details stay on the phone, so B2B bills are not split out.";

const sum = <T,>(rows: T[], pick: (r: T) => number) => rows.reduce((s, r) => s + pick(r), 0);

/** "2.5%" from the server's rate text ("2.5"); anything that is not a number is shown as sent. */
function ratePctText(ratePct: string): string {
  return /^\d+(\.\d+)?$/.test(ratePct) ? `${ratePct}%` : displayText(ratePct);
}

export function TaxSection({ answer }: { answer: Tax }) {
  const { documents, components, hsn, charges } = answer;

  return (
    <div className="space-y-4">
      <SectionCard title="Documents" flush>
        <Table>
          <THead>
            <tr>
              <TH>Type</TH>
              <TH>Section</TH>
              <TH align="right">Bills</TH>
              <TH align="right">Taxable</TH>
              <TH align="right">Tax</TH>
              <TH align="right">Total</TH>
            </tr>
          </THead>
          <tbody>
            {documents.length === 0 ? (
              <NoneRow columns={6} />
            ) : (
              documents.map((d, i) => (
                <TR key={`${d.documentType}\u0000${d.section}\u0000${i}`}>
                  <TD className="font-medium">{documentTypeLabel(d.documentType)}</TD>
                  <TD className="text-fg-muted">{sectionLabel(d.section)}</TD>
                  <TD align="right" className="tabular">{count(d.bills)}</TD>
                  <TD align="right" className="tabular">{rupees(d.taxableMinor)}</TD>
                  <TD align="right" className="tabular">{rupees(d.taxMinor)}</TD>
                  <TD align="right" className="tabular">{rupees(d.grandTotalMinor)}</TD>
                </TR>
              ))
            )}
            {documents.length > 0 ? (
              <TotalRow
                cells={[
                  '',
                  count(sum(documents, (d) => d.bills)),
                  rupees(sum(documents, (d) => d.taxableMinor)),
                  rupees(sum(documents, (d) => d.taxMinor)),
                  rupees(sum(documents, (d) => d.grandTotalMinor)),
                ]}
              />
            ) : null}
          </tbody>
        </Table>
        <CardFooter className="text-sm">
          <span className="text-fg-muted">Round-off</span>
          <span data-figure="round-off" className="ml-auto tabular font-semibold text-fg">{rupees(answer.roundOffMinor)}</span>
        </CardFooter>
      </SectionCard>

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard title="Tax by rate" flush>
          <Table>
            <THead>
              <tr>
                <TH>Component</TH>
                <TH align="right">Rate</TH>
                <TH align="right">Taxable</TH>
                <TH align="right">Tax</TH>
              </tr>
            </THead>
            <tbody>
              {components.length === 0 ? (
                <NoneRow columns={4} />
              ) : (
                components.map((c, i) => (
                  <TR key={`${c.component}\u0000${c.ratePct}\u0000${i}`}>
                    <TD className="font-medium">{taxComponentLabel(c.component)}</TD>
                    <TD align="right" className="tabular">{ratePctText(c.ratePct)}</TD>
                    <TD align="right" className="tabular">{rupees(c.taxableMinor)}</TD>
                    <TD align="right" className="tabular">{rupees(c.amountMinor)}</TD>
                  </TR>
                ))
              )}
              {components.length > 0 ? (
                <TotalRow cells={['', '', rupees(sum(components, (c) => c.amountMinor))]} />
              ) : null}
            </tbody>
          </Table>
        </SectionCard>

        <SectionCard title="HSN/SAC" flush>
          <Table>
            <THead>
              <tr>
                <TH>Code</TH>
                <TH align="right">Rate</TH>
                <TH align="right">Qty</TH>
                <TH align="right">Taxable</TH>
                <TH align="right">Tax</TH>
              </tr>
            </THead>
            <tbody>
              {hsn.length === 0 ? (
                <NoneRow columns={5} />
              ) : (
                hsn.map((h, i) => (
                  <TR key={`${h.hsnSac}\u0000${h.taxRateThousandths}\u0000${i}`}>
                    <TD className={h.hsnSac === '' ? 'text-fg-muted' : 'tabular font-medium'}>
                      {h.hsnSac === '' ? 'Not set' : displayText(h.hsnSac)}
                    </TD>
                    <TD align="right" className="tabular">{rateThousandths(h.taxRateThousandths)}</TD>
                    <TD align="right" className="tabular">{count(h.qty)}</TD>
                    <TD align="right" className="tabular">{rupees(h.taxableMinor)}</TD>
                    <TD align="right" className="tabular">{rupees(h.taxMinor)}</TD>
                  </TR>
                ))
              )}
            </tbody>
          </Table>
        </SectionCard>

        <SectionCard title="Charges" flush>
          <Table>
            <THead>
              <tr>
                <TH>Kind</TH>
                <TH align="right">Bills</TH>
                <TH align="right">Amount</TH>
                <TH align="right">Tax</TH>
              </tr>
            </THead>
            <tbody>
              {charges.length === 0 ? (
                <NoneRow columns={4} />
              ) : (
                charges.map((c, i) => (
                  <TR key={`${c.kind}\u0000${i}`}>
                    <TD className="font-medium">{chargeLabel(c.kind)}</TD>
                    <TD align="right" className="tabular">{count(c.bills)}</TD>
                    <TD align="right" className="tabular">{rupees(c.amountMinor)}</TD>
                    <TD align="right" className="tabular">{rupees(c.taxMinor)}</TD>
                  </TR>
                ))
              )}
            </tbody>
          </Table>
          <CardFooter className="text-sm text-fg-muted">
            Service charge: {count(answer.serviceCharge.accepted)} accepted, {count(answer.serviceCharge.declined)} declined
          </CardFooter>
        </SectionCard>

        <SectionCard title="Credit notes" flush>
          <Table>
            <THead>
              <tr>
                <TH align="right">Notes</TH>
                <TH align="right">Taxable</TH>
                <TH align="right">Tax</TH>
              </tr>
            </THead>
            <tbody>
              <TR>
                <TD align="right" className="tabular">{count(answer.creditNotes.notes)}</TD>
                <TD align="right" className="tabular">{rupees(answer.creditNotes.taxableMinor)}</TD>
                <TD align="right" className="tabular">{rupees(answer.creditNotes.taxMinor)}</TD>
              </TR>
            </tbody>
          </Table>
        </SectionCard>
      </div>

      <p className="text-xs text-fg-subtle">{TAX_FOOTNOTE}</p>
    </div>
  );
}
