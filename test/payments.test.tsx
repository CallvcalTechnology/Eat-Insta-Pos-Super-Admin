// From eatinsta-insights 830a345 (test/payments.test.tsx); keep in step.
// Payments: the app's words for each method, On credit shown, the store's own
// names under a method when they say more, shares and totals, server order.

import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from './utils';
import { caseAnswer } from './cases';
import { PaymentsSection } from '@/components/analytics/sections/payments';
import { paymentKindLabel, PAYMENT_KIND_LABELS } from '@/components/analytics/labels';

const rows = () =>
  Array.from(document.querySelectorAll('tbody tr')).map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => td.textContent));

describe('Payments', () => {
  it("payment methods use the app's words, and On credit is shown", () => {
    const answer = caseAnswer('payments');
    renderWithProviders(<PaymentsSection answer={answer} />);

    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Method', 'Bills', 'Amount', 'Share', 'Previous']);
    const all = rows();
    // The server's order; each code in the app's words. ON_ACCOUNT is "On credit".
    expect(all.slice(0, -1).map((r) => r[0])).toEqual(['Card', 'Cash', 'On credit', 'UPI']);
    expect(all[0]).toEqual(['Card', '2', '₹930.00', '44.9%', '₹0.00']);
    expect(all[1]).toEqual(['Cash', '4', '₹691.00', '33.3%', '₹410.00']);
    // Totals: 9 payments, ₹2,073.00 against ₹494.00 before.
    expect(all.at(-1)).toEqual(['Total', '9', '₹2,073.00', '', '₹494.00']);
    // The On credit line, from the answer's own figure.
    expect(document.querySelector('[data-figure="on-credit"]')).toHaveTextContent('₹294.00');
    expect(screen.getByText(/^On credit: bills to be paid later/)).toBeInTheDocument();

    // Every code the app knows, and anything else reads "Other" (as the app's methodLabelOf).
    expect(PAYMENT_KIND_LABELS).toEqual({
      CASH: 'Cash',
      UPI: 'UPI',
      CARD: 'Card',
      CHEQUE: 'Cheque',
      BANK: 'Bank',
      OTHER: 'Other',
      ON_ACCOUNT: 'On credit',
    });
    expect(paymentKindLabel('CRYPTO')).toBe('Other');
  });

  it("a method's own names are listed under it when they say more than the method", () => {
    const answer = caseAnswer('payments');
    answer.names = [
      { kind: 'CARD', name: 'Card', amountMinor: 93000 },
      { kind: 'CASH', name: 'Cash', amountMinor: 69100 },
      { kind: 'ON_ACCOUNT', name: 'Tab ‮x', amountMinor: 29400 },
      { kind: 'UPI', name: 'PhonePe', amountMinor: 10000 },
      { kind: 'UPI', name: 'GPay', amountMinor: 5800 },
    ];
    renderWithProviders(<PaymentsSection answer={answer} />);
    const under = (kind: string) =>
      Array.from(document.querySelectorAll(`tr[data-name-of="${kind}"]`)).map((tr) => tr.querySelector('td')!.textContent);
    expect(under('UPI')).toEqual(['PhonePe', 'GPay']);
    expect(under('ON_ACCOUNT')).toEqual(['Tab [U+202E]x']);
    // "Cash" under Cash adds nothing, so it is not repeated.
    expect(under('CASH')).toEqual([]);
    expect(under('CARD')).toEqual([]);
    // The names sit right under their method.
    const order = Array.from(document.querySelectorAll('tbody tr')).map((tr) => tr.querySelector('td')!.textContent);
    expect(order.slice(2, 7)).toEqual(['On credit', 'Tab [U+202E]x', 'UPI', 'PhonePe', 'GPay']);
  });
});
