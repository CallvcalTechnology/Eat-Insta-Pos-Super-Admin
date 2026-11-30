// Free text from a phone or a form is shown safely: markup stays text (React
// escapes it) and direction controls are shown as visible marks, so a name
// cannot reorder itself on screen (security review, M7).

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from './utils';
import { displayText } from '@/lib/format';
import { InstallsTable } from '@/components/installs/installs-table';
import InstallPage from '@/app/(app)/installs/[id]/page';
import KeysPage from '@/app/(app)/keys/page';
import type { InstallSummary, KeySummary } from '@/lib/api/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/installs',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({ id: 'i1' }),
}));

/** The reviewer's probe. */
const PROBE = 'Spice ‮gnorw‬ <img src=x onerror=alert(1)>';
const CONTROLS = /[‪-‮⁦-⁩]/;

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

describe('displayText', () => {
  it('shows each direction control as a visible mark and leaves other text alone', () => {
    expect(displayText(PROBE)).toBe('Spice [U+202E]gnorw[U+202C] <img src=x onerror=alert(1)>');
    for (const c of ['‪', '‫', '‬', '‭', '‮', '⁦', '⁧', '⁨', '⁩']) {
      const shown = displayText(`a${c}b`);
      expect(shown).not.toMatch(CONTROLS);
      expect(shown).toBe(`a[U+${c.codePointAt(0)!.toString(16).toUpperCase()}]b`);
    }
    expect(displayText('Café Zest — नमस्ते')).toBe('Café Zest — नमस्ते');
    expect(displayText(null)).toBe('—');
    expect(displayText('   ')).toBe('—');
    expect(displayText(undefined, 'Eatinsta admin')).toBe('Eatinsta admin');
  });
});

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

  it('the keys list shows a label the same way', async () => {
    const key: KeySummary = {
      id: 'k1',
      shortName: 'EIK-008J',
      label: PROBE,
      phone: null,
      note: 'note ‮etah',
      status: 'ACTIVE',
      origin: 'ADMIN',
      issuedAt: '2026-11-30T09:00:00.000Z',
      revokedAt: null,
      revokedReason: null,
      createdAt: '2026-11-30T09:00:00.000Z',
      installCount: 0,
      activeRestaurants: 0,
      lastCheckInAt: null,
    };
    vi.stubGlobal('fetch', vi.fn(async () => ok({ items: [key], total: 1, page: 1, limit: 50 })));
    const { container } = renderWithProviders(<KeysPage />);
    expect(await screen.findByText(displayText(PROBE))).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).not.toMatch(CONTROLS);
  });
});
