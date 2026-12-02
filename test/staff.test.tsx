// From eatinsta-insights 830a345 (test/staff.test.tsx); keep in step.
// Staff: billers and waiters as the server names them; a removed member keeps
// their name, a missing one is "Unknown", and every name is text.

import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from './utils';
import { caseAnswer } from './cases';
import { StaffSection } from '@/components/analytics/sections/staff';

const rowsOf = (title: string) =>
  Array.from(document.querySelectorAll(`[data-section="${title}"] tbody tr`)).map((tr) =>
    Array.from(tr.querySelectorAll('td')).map((td) => td.textContent),
  );

describe('Staff', () => {
  it('staff tables name removed members and say Unknown for missing ones', () => {
    const answer = caseAnswer('staff');
    // The cases' billers: Meera (the owner) and Ravi, a cashier whose team_members row has deleted_at set
    // (B2's "a removed staff member who billed"): he keeps his name. Added here: a bill with no actor
    // (the server's "Unknown"), a waiter whose name never arrived (empty), and a name with a control.
    answer.billers.push({ memberId: null, name: 'Unknown', roleTitle: '', bills: 1, billedMinor: 5000 });
    answer.waiters.push({ memberId: '5a1e5000-0000-7000-8000-0000000000ff', name: '', orders: 1, billedMinor: 1000, guests: 2 });
    answer.waiters.push({ memberId: '5a1e5000-0000-7000-8000-0000000000fe', name: 'Asha ‮x', orders: 1, billedMinor: 1000, guests: 1 });
    const { container } = renderWithProviders(<StaffSection answer={answer} />);

    expect(Array.from(document.querySelectorAll('[data-section="Billers"] th')).map((h) => h.textContent)).toEqual(['Name', 'Role', 'Bills', 'Sales']);
    expect(rowsOf('Billers')).toEqual([
      ['Meera', 'Owner', '7', '₹1,989.00'],
      ['Ravi', 'Cashier', '1', '₹105.00'],
      ['Unknown', '—', '1', '₹50.00'],
    ]);
    expect(Array.from(document.querySelectorAll('[data-section="Waiters"] th')).map((h) => h.textContent)).toEqual(['Name', 'Orders', 'Sales', 'Guests']);
    expect(rowsOf('Waiters')).toEqual([
      ['Asha', '2', '₹1,369.00', '6'],
      ['Unknown', '1', '₹10.00', '2'],
      ['Asha [U+202E]x', '1', '₹10.00', '1'],
    ]);
    expect(container.textContent).not.toMatch(/[‪-‮⁦-⁩]/);
  });
});
