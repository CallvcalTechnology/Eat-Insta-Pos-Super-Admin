// The store details an app business's owner filled in on the phone (pos-backend D82), on its Overview.

import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from './utils';
import { OverviewTab } from '@/components/business/record/overview-tab';
import type { AppBusinessPart, BusinessDetail } from '@/lib/api/types';
import { formatClock } from '@/lib/format';
import { appDetail, appPart, webDetail } from './business-fixtures';

vi.mock('next/navigation', () => ({ usePathname: () => '/businesses/a1', useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

const NONE: Partial<AppBusinessPart> = { description: null, cuisines: [], hours: null, hoursStatus: null, photos: [] };
const shown = (app: Partial<AppBusinessPart> = {}, over: Partial<BusinessDetail> = {}) => {
  renderWithProviders(<OverviewTab business={appDetail({ ...over, app: appPart(app) })} />);
  return screen.getByRole('heading', { level: 2, name: 'Store details' }).closest('[data-section]') as HTMLElement;
};

describe('store details', () => {
  it('are the description, the food types, whether it is open and its times, Monday first', () => {
    const card = shown();
    expect(card).toHaveTextContent('Filter coffee and small plates');
    expect(card).toHaveTextContent('South Indian, Cafe');
    expect(within(card).getByText('Open with main hours')).toBeInTheDocument();
    const [times] = within(card).getAllByRole('list');
    const days = within(times!).getAllByRole('listitem').map((d) => d.textContent);
    expect(days).toHaveLength(7);
    expect(days[0]).toBe('Mon7:00 am – 11:30 am, 4:00 pm – 11:00 pm');
    expect(days[1]).toBe('Tue7:00 am – 11:00 pm');
    // Closed on Sundays, though the phone still sends the times it had.
    expect(days[6]).toBe('SunClosed');
  });

  it.each([
    ['noMainHours', 'Open with no main hours'],
    ['temporarilyClosed', 'Temporarily closed'],
    ['permanentlyClosed', 'Permanently closed'],
    ['somethingNew', 'somethingNew'],
  ])('%s is "%s", without times that do not count', (hoursStatus, says) => {
    const card = shown({ hoursStatus });
    expect(within(card).getByText(says)).toBeInTheDocument();
    expect(card).not.toHaveTextContent('Opening times');
  });

  it('shows each photo small, opening in a new tab; one that cannot be shown keeps its link', () => {
    const card = shown();
    const photo = within(card).getByRole('link', { name: 'Photo 2' });
    expect(photo).toHaveAttribute('href', 'https://api.example.test/media/public/business_photo/two.jpg');
    expect(photo).toHaveAttribute('target', '_blank');
    const picture = within(photo).getByRole('img');
    // From where the server keeps it, not through an image service of this site.
    expect(picture).toHaveAttribute('src', 'https://api.example.test/media/public/business_photo/two.jpg');
    fireEvent.error(picture);
    expect(within(photo).queryByRole('img')).toBeNull();
    expect(within(card).getByRole('link', { name: 'Photo 2' })).toHaveTextContent('Photo 2');
  });

  it('say so when the phone sent none, and are not shown once erased or for a web business', () => {
    expect(shown(NONE)).toHaveTextContent('No store details');
    const none = () => screen.queryAllByRole('heading', { level: 2, name: 'Store details' });
    expect(none()).toHaveLength(1);
    renderWithProviders(<OverviewTab business={appDetail({ detailsErasedAt: '2026-12-02T10:00:00.000Z', app: appPart(NONE) })} />);
    renderWithProviders(<OverviewTab business={webDetail()} />);
    expect(none()).toHaveLength(1);
  });

  it('writes a time on the shop’s clock as the rest of the console does', () => {
    expect(['00:00', '09:05', '12:30', '23:59'].map(formatClock)).toEqual(['12:00 am', '9:05 am', '12:30 pm', '11:59 pm']);
  });
});
