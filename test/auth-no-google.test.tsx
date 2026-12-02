// With no Google client id configured there is NO way into the admin, and the
// sign-in screen says exactly that, naming the setting (EATINSTA_O2_GOOGLE_ONLY_PLAN,
// G3). A Google button with nothing behind it looks live, does nothing, and
// reads as a broken app.
//
// Its own file because `GOOGLE_CLIENT_ID` is read once, when the module is
// first imported: `test/auth-gate.test.tsx` sets the variable before that
// happens, and this one has to leave it unset.

import * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.hoisted(() => {
  delete process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
});

import { AuthScreen } from '@/components/auth/auth-screen';
import { NO_GOOGLE_CLIENT } from '@/components/auth/google-button';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/installs',
  useSearchParams: () => new URLSearchParams(),
}));

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('no request may be made'))));
});

describe('sign-in with no Google client configured', () => {
  it('says so instead of showing a button that does nothing', () => {
    render(<AuthScreen />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Eatinsta admin');
    expect(screen.getByText(NO_GOOGLE_CLIENT)).toBeInTheDocument();
    // Said once, in the house warning band, inside the same card.
    expect(screen.getAllByRole('status')).toHaveLength(1);
    // Nothing to press, and nothing else offered instead.
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByLabelText('Mobile number')).toBeNull();
    expect(screen.queryByLabelText(/password/i)).toBeNull();
    expect(screen.queryByText('Loading Google sign-in…')).toBeNull();
  });
});
