// From eatinsta-insights 46d1839 (test/items.test.tsx); keep in step.
// Items: the toolbar switches items and categories, rows keep the server's
// order, the totals close the table, and every name a phone sent is shown
// through displayText.

import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from './utils';
import { caseAnswer } from './cases';
import { ItemsSection } from '@/components/analytics/sections/items';
import { displayText } from '@/lib/analytics/display';
import { count, rupees, shareOf } from '@/lib/analytics/format';

const bodyRows = () =>
  Array.from(document.querySelectorAll('tbody tr')).map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => td.textContent));

/** The reviewer's probe (M7): direction controls, markup, and a Cyrillic look-alike "а". */
const PROBE = 'Pаneer ‮akkit‬‏ 10-20 <img src=x onerror=alert(1)>';
const CONTROLS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/;

describe('Items', () => {
  it("items and categories switch in the toolbar and keep the server's order", async () => {
    const answer = caseAnswer('items');
    const user = userEvent.setup();
    renderWithProviders(<ItemsSection answer={answer} />);

    // The switch is in the card's toolbar, beside the title.
    const card = document.querySelector<HTMLElement>('[data-section="Items"]')!;
    const toolbar = card.firstElementChild as HTMLElement;
    expect(within(toolbar).getByRole('heading', { level: 2, name: 'Items' })).toBeInTheDocument();
    expect(within(toolbar).getByRole('tab', { name: 'Items' })).toHaveAttribute('aria-selected', 'true');

    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Item', 'Category', 'Qty', 'Sales', 'Share']);
    const items = bodyRows();
    // Exactly the server's rows, in the server's order (by amount, not re-sorted here), then the totals.
    expect(items.slice(0, -1)).toEqual(
      answer.items.map((it) => [it.name, it.categoryName, count(it.qty), rupees(it.amountMinor), shareOf(it.amountMinor, answer.totalAmountMinor)]),
    );
    expect(items.at(-1)).toEqual(['Total', '', count(answer.totalQty), rupees(answer.totalAmountMinor), '']);
    // Anchors: Paneer Tikka first, ₹798.00 of ₹2,028.30.
    expect(items[0]).toEqual(['Paneer Tikka', 'Mains', '4', '₹798.00', '39.3%']);
    expect(items.at(-1)![3]).toBe('₹2,028.30');

    await user.click(within(toolbar).getByRole('tab', { name: 'Categories' }));
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Category', 'Qty', 'Sales', 'Share']);
    const categories = bodyRows();
    expect(categories.slice(0, -1).map((r) => r[0])).toEqual(answer.categories.map((c) => c.name));
    expect(categories[0]).toEqual(['Mains', '5', '₹1,060.50', '52.3%']);
    expect(categories.at(-1)).toEqual(['Total', count(answer.totalQty), rupees(answer.totalAmountMinor), '']);
  });

  it('a name with direction controls or look-alikes is shown through displayText', () => {
    const answer = caseAnswer('items');
    answer.items[0] = { ...answer.items[0]!, name: PROBE, categoryName: 'Mains ⁧x' };
    answer.items[1] = { ...answer.items[1]!, name: '', categoryName: '' };
    const { container } = renderWithProviders(<ItemsSection answer={answer} />);
    expect(screen.getByText(displayText(PROBE))).toBeInTheDocument();
    expect(screen.getByText('Mains [U+2067]x')).toBeInTheDocument();
    // The look-alike stays visible as text; no control survives, and no element comes from a name.
    expect(container.textContent).toContain('Pаneer [U+202E]akkit[U+202C][U+200F] 10-20');
    expect(container.textContent).not.toMatch(CONTROLS);
    expect(container.querySelector('img')).toBeNull();
    // A name that never arrived reads "Unknown".
    expect(bodyRows()[1]!.slice(0, 2)).toEqual(['Unknown', 'Unknown']);
  });
});
