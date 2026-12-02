// From eatinsta-insights 830a345 (test/orders.test.tsx); keep in step.
// Orders from the shared sales cases: a tile per order type with its share and
// the previous period, dine-in's sales per guest, and the tables.

import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from './utils';
import { caseAnswer } from './cases';
import { OrdersSection } from '@/components/analytics/sections/orders';

const tile = (label: string) => document.querySelector<HTMLElement>(`[data-tile="${label}"]`)!;

describe('Orders', () => {
  it('order types show bills, share and the previous period; dine-in shows sales per guest', () => {
    const answer = caseAnswer('orders');
    renderWithProviders(<OrdersSection answer={answer} />);

    // The three types, in the server's order, in the plan's words.
    expect(Array.from(document.querySelectorAll('[data-tile]')).map((t) => t.getAttribute('data-tile'))).toEqual([
      'Dine in',
      'Takeaway',
      'Delivery',
    ]);
    // 3 of 8 bills dine-in (1 before), 4 takeaway (1 before), 1 delivery (none before).
    expect(tile('Dine in')).toHaveTextContent('3');
    expect(tile('Dine in')).toHaveTextContent('37.5% of bills · ₹1,369');
    expect(tile('Dine in')).toHaveTextContent('200.0% vs previous');
    expect(tile('Takeaway')).toHaveTextContent('50.0% of bills · ₹431');
    expect(tile('Takeaway')).toHaveTextContent('300.0% vs previous');
    expect(tile('Delivery')).toHaveTextContent('12.5% of bills · ₹294');
    expect(tile('Delivery')).toHaveTextContent('New');

    const dineIn = document.querySelector<HTMLElement>('[data-section="Dine in"]')!;
    const facts = Array.from(dineIn.querySelectorAll('dt')).map((dt) => [dt.textContent, dt.nextElementSibling!.textContent]);
    expect(facts).toEqual([
      ['Orders', '2'],
      ['Guests', '6'],
      ['Sales', '₹1,369.00'],
      ['Sales per guest', '₹228.17'],
    ]);

    const tables = document.querySelector<HTMLElement>('[data-section="Tables"]')!;
    expect(within(tables).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Table', 'Area', 'Bills', 'Sales', 'Guests']);
    const rows = Array.from(tables.querySelectorAll('tbody tr')).map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => td.textContent));
    expect(rows).toEqual([
      ['T2', 'Main hall', '2', '₹930.00', '2'],
      ['T1', 'Main hall', '1', '₹439.00', '4'],
    ]);
  });

  it('no table orders say so inside the same table', () => {
    const answer = caseAnswer('orders');
    renderWithProviders(<OrdersSection answer={{ ...answer, tables: [] }} />);
    expect(screen.getByText('No table orders in this period')).toBeInTheDocument();
  });
});
