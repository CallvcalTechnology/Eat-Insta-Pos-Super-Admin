// From eatinsta-insights 830a345 (test/adjustments.test.tsx); keep in step.
// Discounts & voids: tiles, a reasons table for each kind, the cancelled items,
// and the cancellations valued "at menu price".

import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from './utils';
import { caseAnswer } from './cases';
import { AdjustmentsSection } from '@/components/analytics/sections/adjustments';

const rowsOf = (title: string) =>
  Array.from(document.querySelectorAll(`[data-section="${title}"] tbody tr`)).map((tr) =>
    Array.from(tr.querySelectorAll('td')).map((td) => td.textContent),
  );
const headsOf = (title: string) => Array.from(document.querySelectorAll(`[data-section="${title}"] th`)).map((h) => h.textContent);
const tile = (label: string) => document.querySelector<HTMLElement>(`[data-tile="${label}"]`)!;

describe('Discounts & voids', () => {
  it('voids, refunds, cancelled orders and cancelled items each list their reasons; No reason given is a reason', () => {
    const answer = caseAnswer('adjustments');
    renderWithProviders(<AdjustmentsSection answer={answer} />);

    expect(Array.from(document.querySelectorAll('[data-tile]')).map((t) => t.getAttribute('data-tile'))).toEqual([
      'Discounts',
      'Voided bills',
      'Refunds',
      'Cancelled orders',
      'Cancelled items',
    ]);
    expect(tile('Discounts')).toHaveTextContent('₹44');
    expect(tile('Discounts')).toHaveTextContent('340.0% vs previous');
    expect(tile('Voided bills')).toHaveTextContent('₹2101 bill');
    expect(tile('Cancelled orders')).toHaveTextContent('1 order, at menu price');
    expect(tile('Cancelled items')).toHaveTextContent('1 item, at menu price');

    expect(headsOf('Voided bills')).toEqual(['Reason', 'Count', 'Value']);
    expect(rowsOf('Voided bills')).toEqual([['Customer left', '1', '₹210.00']]);
    expect(rowsOf('Refunds')).toEqual([['No reason given', '1', '₹21.00']]);
    expect(headsOf('Cancelled orders')).toEqual(['Reason', 'Count', 'Value at menu price']);
    expect(rowsOf('Cancelled orders')).toEqual([['Wrong item', '1', '₹220.00']]);
    expect(headsOf('Cancelled items')).toEqual(['Reason', 'Count', 'Value at menu price']);
    expect(rowsOf('Cancelled items')).toEqual([['No reason given', '1', '₹20.00']]);

    expect(headsOf('Items cancelled')).toEqual(['Item', 'Qty', 'Value at menu price']);
    expect(rowsOf('Items cancelled')).toEqual([['Tea', '1', '₹20.00']]);
  });

  it('a kind with nothing in the period says so inside its table', () => {
    const answer = caseAnswer('adjustments');
    answer.voids = { bills: 0, amountMinor: 0, reasons: [] };
    renderWithProviders(<AdjustmentsSection answer={answer} />);
    expect(rowsOf('Voided bills')).toEqual([['None in this period']]);
    expect(screen.getAllByText('None in this period')).toHaveLength(1);
  });
});
