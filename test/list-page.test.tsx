// ListPage is the one frame every list page uses: the top bar → the toolbar (search left, Filters
// and the page's actions right) → a state or the table in one card. The states share the card, so
// the page keeps its shape as data arrives.

import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from './utils';
import { ListPage } from '@/components/frame/list-page';
import { ApiError } from '@/lib/api/client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/installs',
  useSearchParams: () => new URLSearchParams(),
}));

type Q = { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown };
const idle: Q = { isLoading: false, isError: false, error: null, refetch: vi.fn() };

function Page({
  query = idle,
  isEmpty = false,
  onSearch = vi.fn(),
  filter = 'all',
  onFilter = vi.fn(),
}: {
  query?: Q;
  isEmpty?: boolean;
  onSearch?: (v: string) => void;
  filter?: string;
  onFilter?: (v: string) => void;
}) {
  return (
    <ListPage
      title="Installs"
      subtitle="Every phone that checked in with an activation key."
      search={{ value: '', onChange: onSearch, placeholder: 'Search installs…', label: 'Search installs' }}
      filters={[
        {
          label: 'Verification',
          value: filter,
          none: 'all',
          onChange: onFilter,
          options: [
            { value: 'all', label: 'All' },
            { value: 'verified', label: 'Verified' },
          ],
        },
      ]}
      actions={<button type="button">New key</button>}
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

/** The one card. */
const cardOf = () => document.querySelector('[data-frame="list-card"]');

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

  it('the toolbar puts the search first, then Filters, then the actions', async () => {
    const onSearch = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<Page onSearch={onSearch} />);

    const search = screen.getByRole('textbox', { name: 'Search installs' });
    const toolbar = search.closest('[data-frame="list-toolbar"]') as HTMLElement;
    expect(toolbar).not.toBeNull();
    expect(toolbar.firstElementChild).toContainElement(search);
    const right = toolbar.lastElementChild as HTMLElement;
    expect(Array.from(right.querySelectorAll('button')).map((b) => b.textContent)).toEqual(['Filters', 'New key']);
    expect(search).toHaveAttribute('placeholder', 'Search installs…');

    await user.type(search, 'r');
    expect(onSearch).toHaveBeenCalledWith('r');
  });

  it('Filters opens the choices, counts the ones in use, and Clear all puts them back', async () => {
    const onFilter = vi.fn();
    const user = userEvent.setup();
    const { rerender } = renderWithProviders(<Page onFilter={onFilter} />);
    expect(screen.queryByRole('tab')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Filters' }));
    expect(screen.getByRole('tab', { name: 'All' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull();
    await user.click(screen.getByRole('tab', { name: 'Verified' }));
    expect(onFilter).toHaveBeenLastCalledWith('verified');

    rerender(<Page onFilter={onFilter} filter="verified" />);
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(onFilter).toHaveBeenLastCalledWith('all');
  });
});
