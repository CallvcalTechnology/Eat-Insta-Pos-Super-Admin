// ListPage is the one frame both list pages use: PageShell → Card → the
// toolbar row (search first, filters last) → a state or the table. The states
// share the card, so the page keeps its shape as data arrives.

import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from './utils';
import { ListPage } from '@/components/frame/list-page';
import { Segmented } from '@/components/ui/segmented';
import { ApiError } from '@/lib/api/client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/installs',
  useSearchParams: () => new URLSearchParams(),
}));

type Q = { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown };
const idle: Q = { isLoading: false, isError: false, error: null, refetch: vi.fn() };

function Page({ query = idle, isEmpty = false, onSearch = vi.fn() }: { query?: Q; isEmpty?: boolean; onSearch?: (v: string) => void }) {
  return (
    <ListPage
      title="Installs"
      subtitle="Every phone that checked in with an activation key."
      search={{ value: '', onChange: onSearch, placeholder: 'Search installs…', label: 'Search installs' }}
      filters={
        <Segmented
          aria-label="Verification"
          value="all"
          onChange={() => {}}
          options={[
            { value: 'all', label: 'All' },
            { value: 'verified', label: 'Verified' },
          ]}
        />
      }
      query={query}
      isEmpty={isEmpty}
      empty={{ title: 'No installs yet', description: 'An install appears after its first check-in.' }}
    >
      <table>
        <tbody>
          <tr>
            <td>the table</td>
          </tr>
        </tbody>
      </table>
    </ListPage>
  );
}

/** The one card, found from the toolbar it holds. */
const cardOf = () => screen.getByRole('textbox', { name: 'Search installs' }).closest('[data-frame="list-card"]');

describe('ListPage', () => {
  it('ListPage shows loading, error and empty inside the same card, then the table', async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithProviders(<Page query={{ ...idle, isLoading: true }} />);
    const card = cardOf();
    expect(card).not.toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Installs');
    expect(card).toContainElement(screen.getByRole('status'));
    expect(screen.getByRole('status')).toHaveTextContent('Loading installs…');
    expect(screen.queryByText('the table')).toBeNull();

    // A 5xx's own sentence is never shown: a pos-backend that is not
    // NODE_ENV=production sends the exception's text (the websites' security
    // review, finding 8).
    const refetch = vi.fn();
    rerender(<Page query={{ ...idle, isError: true, error: new ApiError('INTERNAL', 'TypeError at line 12 of listInstalls', 500), refetch }} />);
    expect(cardOf()).toBe(card);
    expect(card).toContainElement(screen.getByRole('alert'));
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong. Please try again.');
    expect(screen.getByRole('alert')).not.toHaveTextContent('TypeError');
    // A 4xx is worded for a person, so it is shown as it came.
    rerender(<Page query={{ ...idle, isError: true, error: new ApiError('FORBIDDEN', 'This store is not yours.', 403), refetch }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('This store is not yours.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);

    rerender(<Page isEmpty />);
    expect(cardOf()).toBe(card);
    expect(card).toHaveTextContent('No installs yet');
    expect(card).toHaveTextContent('An install appears after its first check-in.');
    expect(screen.queryByText('the table')).toBeNull();

    rerender(<Page />);
    expect(cardOf()).toBe(card);
    expect(card).toContainElement(screen.getByText('the table'));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('the list toolbar puts the search first and the filters last', async () => {
    const onSearch = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<Page onSearch={onSearch} />);

    const search = screen.getByRole('textbox', { name: 'Search installs' });
    const toolbar = search.closest('[data-frame="list-toolbar"]') as HTMLElement;
    expect(toolbar).not.toBeNull();
    // pos-business's Menu toolbar classes, through the shared CardToolbar.
    expect(toolbar.className).toContain('border-b');
    expect(toolbar.className).toContain('px-4');
    expect(toolbar.className).toContain('py-3');
    const kids = Array.from(toolbar.children);
    expect(kids[0]).toContainElement(search);
    expect(kids[kids.length - 1]).toBe(screen.getByRole('tablist', { name: 'Verification' }));
    expect(search).toHaveAttribute('placeholder', 'Search installs…');

    await user.type(search, 'r');
    expect(onSearch).toHaveBeenCalledWith('r');
  });
});
