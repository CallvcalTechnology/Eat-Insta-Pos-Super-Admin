// From eatinsta-insights 830a345 (test/tax.test.tsx); keep in step.
// Tax from the shared sales cases: the tables add up, the codes read in the
// app's words, and the footnote says it is not a GST return.

import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from './utils';
import { caseAnswer } from './cases';
import { TaxSection, TAX_FOOTNOTE } from '@/components/analytics/sections/tax';
import { rupees } from '@/lib/analytics/format';

const rowsOf = (title: string) =>
  Array.from(document.querySelectorAll(`[data-section="${title}"] tbody tr`)).map((tr) =>
    Array.from(tr.querySelectorAll('td')).map((td) => td.textContent),
  );
const headsOf = (title: string) => Array.from(document.querySelectorAll(`[data-section="${title}"] th`)).map((h) => h.textContent);

describe('Tax', () => {
  it("the tax page adds up: documents' tax equals the components' tax for the cases", () => {
    const answer = caseAnswer('tax');
    renderWithProviders(<TaxSection answer={answer} />);

    // The answer itself agrees: Σ documents.taxMinor = Σ components.amountMinor.
    const docTax = answer.documents.reduce((s, d) => s + d.taxMinor, 0);
    const compTax = answer.components.reduce((s, c) => s + c.amountMinor, 0);
    expect(docTax).toBe(compTax);
    expect(docTax).toBe(18786);

    // And the page shows both totals equal.
    expect(headsOf('Documents')).toEqual(['Type', 'Section', 'Bills', 'Taxable', 'Tax', 'Total']);
    const docs = rowsOf('Documents');
    expect(docs).toEqual([
      ['Tax invoice', 'GST', '7', '₹1,305.80', '₹67.86', '₹1,374.00'],
      ['VAT invoice', 'VAT', '1', '₹600.00', '₹120.00', '₹720.00'],
      ['Total', '', '8', '₹1,905.80', '₹187.86', '₹2,094.00'],
    ]);
    expect(headsOf('Tax by rate')).toEqual(['Component', 'Rate', 'Taxable', 'Tax']);
    const comps = rowsOf('Tax by rate');
    expect(comps.slice(0, -1)).toEqual([
      ['CGST', '2.5%', '₹1,286.00', '₹32.15'],
      ['CGST', '9%', '₹19.80', '₹1.78'],
      ['SGST', '2.5%', '₹1,286.00', '₹32.15'],
      ['SGST', '9%', '₹19.80', '₹1.78'],
      ['VAT', '20%', '₹600.00', '₹120.00'],
    ]);
    expect(comps.at(-1)).toEqual(['Total', '', '', rupees(compTax)]);
    expect(docs.at(-1)![4]).toBe(comps.at(-1)![3]);

    expect(headsOf('HSN/SAC')).toEqual(['Code', 'Rate', 'Qty', 'Taxable', 'Tax']);
    expect(rowsOf('HSN/SAC')).toEqual([
      ['Not set', '20%', '2', '₹600.00', '₹120.00'],
      ['996331', '5%', '17', '₹1,246.00', '₹62.30'],
    ]);
    expect(rowsOf('Charges')).toEqual([
      ['Delivery', '1', '₹30.00', '₹1.50'],
      ['Packing', '1', '₹10.00', '₹0.50'],
      ['Service charge', '1', '₹19.80', '₹3.56'],
    ]);
    expect(screen.getByText('Service charge: 1 accepted, 1 declined')).toBeInTheDocument();
    expect(document.querySelector('[data-figure="round-off"]')).toHaveTextContent('₹0.34');
    expect(rowsOf('Credit notes')).toEqual([['1', '₹20.00', '₹1.00']]);
  });

  it('the tax footnote says it is not a GST return', () => {
    renderWithProviders(<TaxSection answer={caseAnswer('tax')} />);
    expect(screen.getByText(TAX_FOOTNOTE)).toBeInTheDocument();
    expect(TAX_FOOTNOTE).toBe(
      "A guide for your accountant, not a GST return. Buyers' details stay on the phone, so B2B bills are not split out.",
    );
  });
});
