// Free text from a phone or a form is shown safely ON THE ADMIN'S SCREENS:
// markup stays text (React escapes it) and direction controls are shown as
// visible marks, so a name cannot reorder itself on screen (security review,
// M7). `displayText` itself is pinned codepoint by codepoint in
// test/display.test.ts, which both sites share.

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from './utils';
import { displayText } from '@/lib/format';
import { InstallsTable } from '@/components/installs/installs-table';
import InstallPage from '@/app/(app)/installs/[id]/page';
import StoresPage from '@/app/(app)/stores/page';
import type { InstallSummary, OfflineStoreSummary } from '@/lib/api/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/installs',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({ id: 'i1' }),
}));

/** The reviewer's probe. */
const PROBE = 'Spice ‮gnorw‬ <img src=x onerror=alert(1)>';
const CONTROLS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/;

const install: InstallSummary = {
  id: 'i1',
  appInstallId: '6f1c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b',
  key: { id: 'k1', shortName: 'EIK-008J', status: 'ACTIVE' },
  restaurantId: null,
  restaurantName: PROBE,
  ownerPhone: '+919999900001',
  verification: 'GOOGLE',
  verifiedPhone: null,
  verifiedEmail: 'a⁧b@example.com',
  verifiedAt: null,
  appVersion: '1.0.0',
  appBuild: 1,
  platform: 'ANDROID',
  osVersion: '15⁦',
  deviceModel: 'realme ‭abc',
  firstCheckInAt: '2026-11-30T09:00:00.000Z',
  lastCheckInAt: '2026-11-30T09:00:00.000Z',
  checkInCount: 1,
  reportedFirstSeenAt: null,
  reportedLastUsedAt: null,
  clockSkewSeconds: 0,
  counts: {},
  consentVersion: '2026-12-01',
  reportedConsentedAt: null,
  consentWithdrawnAt: null,
  erasedByAdminAt: null,
};

const ok = (data: unknown) =>
  new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { 'content-type': 'application/json' } });

beforeEach(() => window.sessionStorage.setItem('eia.accessToken', 'access-1'));
afterEach(() => vi.unstubAllGlobals());

describe('the probe on screen', () => {
  it('the installs table shows the name as text, with no control and no element from it', () => {
    const { container } = renderWithProviders(<InstallsTable installs={[install]} />);
    expect(screen.getByRole('link', { name: displayText(PROBE) })).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).not.toMatch(CONTROLS);
    expect(container.textContent).toContain('realme [U+202D]abc');
    expect(container.textContent).toContain('Android 15[U+2066]');
    expect(container.textContent).toContain('a[U+2067]b@example.com');
  });

  it("an install's page shows it the same way, title included", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ok({ ...install, checkIns: [] })));
    const { container } = renderWithProviders(<InstallPage />);
    expect(await screen.findByRole('heading', { level: 1, name: displayText(PROBE) })).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).not.toMatch(CONTROLS);
  });

  it('the offline stores list shows a store and its owner the same way', async () => {
    const store: OfflineStoreSummary = {
      id: '0193a111-0000-7000-8000-000000000001',
      name: PROBE,
      contactPhone: '+919999900001',
      owner: { id: 'u1', name: 'Owner ‮eman', email: 'a⁧b@example.com' },
      key: { id: 'k1', shortName: 'EIK-008J', status: 'ACTIVE', userId: 'u1' },
      phones: 1,
      verified: true,
      online: null,
      firstSeenAt: '2026-11-30T09:00:00.000Z',
      lastSeenAt: '2026-11-30T09:00:00.000Z',
    };
    vi.stubGlobal('fetch', vi.fn(async () => ok({ items: [store], total: 1, page: 1, limit: 50 })));
    const { container } = renderWithProviders(<StoresPage />);
    expect(await screen.findByText(displayText(PROBE))).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).not.toMatch(CONTROLS);
  });
});
