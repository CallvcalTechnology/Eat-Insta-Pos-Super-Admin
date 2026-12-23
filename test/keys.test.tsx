// Activation keys: making one, its page (QR, message, WhatsApp, copy and
// download) and revoking it. Pages are mounted whole with fetch
// mocked, so the requests the server would receive are what is asserted.

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from './utils';
import vectors from './fixtures/activation-key-vectors.json';

// A pass-through spy: the real encoder runs, and the test sees how it was called.
const qr = vi.hoisted(() => ({ factory: [] as unknown[][], addData: [] as unknown[][], make: 0, darkCount: 0 }));
vi.mock('qrcode-generator', async (importOriginal) => {
  const real = ((await importOriginal()) as { default: (t: number, l: string) => { addData: (...a: unknown[]) => void; make: () => void; getModuleCount: () => number; isDark: (r: number, c: number) => boolean } }).default;
  const spy = (typeNumber: number, level: string) => {
    qr.factory.push([typeNumber, level]);
    const code = real(typeNumber, level);
    return {
      ...code,
      addData: (...a: unknown[]) => {
        qr.addData.push(a);
        code.addData(...a);
      },
      make: () => {
        qr.make += 1;
        code.make();
        let n = 0;
        const size = code.getModuleCount();
        for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (code.isDark(r, c)) n++;
        qr.darkCount = n;
      },
      getModuleCount: () => code.getModuleCount(),
      isDark: (r: number, c: number) => code.isDark(r, c),
    };
  };
  return { default: spy };
});

import UsersPage from '@/app/(app)/users/page';
import KeyPage from '@/app/(app)/keys/[id]/page';
import { KeyQr } from '@/components/keys/key-qr';
import { shareMessage, whatsAppLink } from '@/lib/share-message';
import type { KeyDetail, KeySummary } from '@/lib/api/types';

const push = vi.fn();
let params: { id: string } = { id: '' };
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push }),
  usePathname: () => '/keys',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => params,
}));

const TOKEN = vectors.valid[0]!.text;

const summary = (over: Partial<KeySummary> = {}): KeySummary => ({
  id: 'k0000000-0000-7000-8000-000000000001',
  shortName: 'EIK-008J',
  label: 'Eatinsta Test',
  phone: '+919999900001',
  note: null,
  status: 'ACTIVE',
  origin: 'ADMIN',
  issuedAt: '2026-11-30T08:00:00.000Z',
  revokedAt: null,
  revokedReason: null,
  createdAt: '2026-11-30T08:00:00.000Z',
  installCount: 1,
  activeRestaurants: 1,
  lastCheckInAt: null,
  user: null,
  business: null,
  ...over,
});
const detail = (over: Partial<KeyDetail> = {}): KeyDetail => ({ ...summary(), token: TOKEN, ...over });

const ok = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ success: true, data }), { status, headers: { 'content-type': 'application/json' } });
const fail = (code: string, message: string, status: number, details?: unknown) =>
  new Response(JSON.stringify({ success: false, code, message, details }), { status, headers: { 'content-type': 'application/json' } });

interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  body: Record<string, unknown> | undefined;
}
let calls: Call[];
let answer: (c: Call) => Response;

beforeEach(() => {
  window.sessionStorage.clear();
  window.sessionStorage.setItem('eia.accessToken', 'access-1');
  calls = [];
  push.mockReset();
  params = { id: '' };
  answer = () => ok({ items: [], total: 0, page: 1, limit: 50 });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const u = new URL(url);
      const call = {
        method: init.method ?? 'GET',
        path: u.pathname,
        query: u.searchParams,
        body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined,
      };
      calls.push(call);
      return answer(call);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());


describe('the QR code', () => {
  it('the QR is made in alphanumeric mode at level M from the key text', () => {
    qr.factory.length = 0;
    qr.addData.length = 0;
    qr.make = 0;
    render(<KeyQr token={TOKEN} />);
    expect(qr.factory).toEqual([[0, 'M']]);
    expect(qr.addData).toEqual([[TOKEN, 'Alphanumeric']]);
    expect(qr.make).toBe(1);
  });

  it('the QR is drawn as an SVG path, with no innerHTML', () => {
    const innerHTML = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML')!;
    const writes = vi.fn();
    Object.defineProperty(Element.prototype, 'innerHTML', {
      ...innerHTML,
      set(v: string) {
        writes(v);
        innerHTML.set!.call(this, v);
      },
    });
    try {
      const { container } = render(<KeyQr token={TOKEN} />);
      const svgs = container.querySelectorAll('svg');
      expect(svgs).toHaveLength(1);
      const svg = svgs[0]!;
      expect(svg.getAttribute('viewBox')).toMatch(/^0 0 \d+ \d+$/);
      expect(svg).toHaveAttribute('role', 'img');
      const paths = svg.querySelectorAll('path');
      expect(paths).toHaveLength(1);
      // One square per dark module, nothing else.
      const squares = paths[0]!.getAttribute('d')!.match(/M\d+ \d+h1v1h-1z/g) ?? [];
      expect(squares.length).toBe(qr.darkCount);
      expect(squares.length).toBeGreaterThan(500);
      expect(writes).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(Element.prototype, 'innerHTML', innerHTML);
    }
  });
});

describe('adding a user makes their key (O3)', () => {
  it("Add user needs a name and a Google email; a bad phone shows the server's field message", async () => {
    const user = userEvent.setup();
    answer = (c) =>
      c.method === 'POST'
        ? fail('BAD_REQUEST', 'Enter a valid mobile number', 400, { field: 'phone' })
        : ok({ items: [], total: 0, page: 1, limit: 50 });
    renderWithProviders(<UsersPage />);

    await user.click(screen.getByRole('button', { name: 'Add user' }));
    const drawer = await screen.findByRole('dialog', { name: 'Add user' });
    const add = within(drawer).getByRole('button', { name: 'Add user' });
    // "Store" in every text a user reads (the owner's answer (a), M2a-R37).
    expect(document.body.textContent).not.toMatch(/restaurant/i);
    expect(add).toBeDisabled();

    await user.type(within(drawer).getByLabelText(/^Name/), 'W2 Test');
    expect(add).toBeDisabled();
    await user.type(within(drawer).getByLabelText(/^Google email/), 'owner@example.com');
    await user.type(within(drawer).getByLabelText(/^Owner's phone/), '12345');
    expect(add).toBeEnabled();
    await user.click(add);

    expect(await within(drawer).findByText('Enter a valid mobile number')).toBeInTheDocument();
    expect(within(drawer).getByLabelText(/^Owner's phone/)).toHaveAttribute('aria-invalid', 'true');
    const post = calls.find((c) => c.method === 'POST')!;
    expect(post.path).toBe('/v1/platform/users');
    expect(post.body).toEqual({ name: 'W2 Test', email: 'owner@example.com', phone: '12345' });
    expect(push).not.toHaveBeenCalled();
  });

  it("an added user opens on their businesses, where the key waits; the key's page shows the QR and the message", async () => {
    const user = userEvent.setup();
    const made = detail({ id: 'k0000000-0000-7000-8000-00000000000a', label: 'W2 Test', note: 'Pilot' });
    const account = { id: 'u0000000-0000-7000-8000-00000000000a', name: 'W2 Test' };
    answer = (c) => (c.method === 'POST' ? ok({ user: account, key: made }, 201) : ok({ items: [], total: 0, page: 1, limit: 50 }));
    const { unmount } = renderWithProviders(<UsersPage />);

    await user.click(screen.getByRole('button', { name: 'Add user' }));
    const drawer = await screen.findByRole('dialog', { name: 'Add user' });
    await user.type(within(drawer).getByLabelText(/^Name/), '  W2 Test ');
    await user.type(within(drawer).getByLabelText(/^Google email/), ' owner@example.com ');
    await user.type(within(drawer).getByLabelText(/^Owner's phone/), '9999900001');
    await user.type(within(drawer).getByLabelText(/^Note/), 'Pilot');
    await user.click(within(drawer).getByRole('button', { name: 'Add user' }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(`/users/${account.id}?tab=businesses`));
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ name: 'W2 Test', email: 'owner@example.com', phone: '9999900001', note: 'Pilot' });
    unmount();

    // The key's page.
    params = { id: made.id };
    answer = (c) =>
      c.path === `/v1/platform/activation-keys/${made.id}` ? ok(made) : ok({ items: [], total: 0, page: 1, limit: 50 });
    renderWithProviders(<KeyPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'EIK-008J' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /QR code/ })).toBeInTheDocument();
    // "Store" in every text a user reads (the owner's answer (a), M2a-R37).
    expect(document.body.textContent).not.toMatch(/restaurant/i);
    const message = shareMessage({ shortName: 'EIK-008J', token: TOKEN });
    expect(screen.getByTestId('share-message').textContent).toBe(message);
    expect(screen.getByRole('link', { name: 'Open in WhatsApp' })).toHaveAttribute('href', whatsAppLink('+919999900001', message));

    await user.click(screen.getByRole('button', { name: 'Copy message' }));
    expect(await navigator.clipboard.readText()).toBe(message);
    await user.click(screen.getByRole('button', { name: 'Copy key' }));
    expect(await navigator.clipboard.readText()).toBe(TOKEN);

    const blobs: Blob[] = [];
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (b: Blob) => (blobs.push(b), 'blob:qr'), revokeObjectURL: () => {} }));
    const clicks = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await user.click(screen.getByRole('button', { name: 'Download QR' }));
    expect(blobs).toHaveLength(1);
    expect(blobs[0]!.type).toBe('image/svg+xml');
    const svgText = await blobs[0]!.text();
    // The same SVG as on screen: the same viewBox and the same path.
    const shown = screen.getByRole('img', { name: /QR code/ });
    expect(svgText).toContain(`viewBox="${shown.getAttribute('viewBox')}"`);
    expect(svgText).toContain(`d="${shown.querySelector('path')!.getAttribute('d')}"`);
    expect(clicks).toHaveBeenCalledTimes(1);
  });
});

describe('revoking', () => {
  it('revoking asks first, then shows Revoked and hides the Revoke button', async () => {
    const user = userEvent.setup();
    const key = detail();
    params = { id: key.id };
    // The server's record: revoked once the revoke has been posted.
    let current: KeyDetail = key;
    answer = (c) => {
      if (c.path === `/v1/platform/activation-keys/${key.id}/revoke`) {
        current = { ...key, status: 'REVOKED', revokedAt: '2026-11-30T09:00:00.000Z', revokedReason: 'Restaurant closed' };
        return ok(current);
      }
      if (c.path === `/v1/platform/activation-keys/${key.id}`) return ok(current);
      return ok({ items: [], total: 0, page: 1, limit: 50 });
    };
    renderWithProviders(<KeyPage />);

    await screen.findByRole('heading', { level: 1, name: 'EIK-008J' });
    expect(screen.getByText('Active')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Revoke' }));

    const dialog = await screen.findByRole('dialog', { name: 'Revoke EIK-008J?' });
    // "Store" in every text a user reads (the owner's answer (a), M2a-R37).
    expect(document.body.textContent).not.toMatch(/restaurant/i);
    // Asked, not yet done.
    expect(calls.some((c) => c.path.endsWith('/revoke'))).toBe(false);
    await user.type(within(dialog).getByLabelText(/Reason/), 'Restaurant closed');
    await user.click(within(dialog).getByRole('button', { name: 'Revoke key' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const post = calls.find((c) => c.path.endsWith('/revoke'))!;
    expect(post.method).toBe('POST');
    expect(post.body).toEqual({ reason: 'Restaurant closed' });
    expect(await screen.findByText('Revoked')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Revoke' })).toBeNull();
    expect(screen.getByText(/Restaurant closed/)).toBeInTheDocument();
  });

  it('a revoke with no reason sends an empty body', async () => {
    const user = userEvent.setup();
    const key = detail();
    params = { id: key.id };
    answer = (c) =>
      c.path.endsWith('/revoke') ? ok({ ...key, status: 'REVOKED', revokedAt: '2026-11-30T09:00:00.000Z' }) : c.path.endsWith(key.id) ? ok(key) : ok({ items: [], total: 0, page: 1, limit: 50 });
    renderWithProviders(<KeyPage />);
    await screen.findByRole('heading', { level: 1, name: 'EIK-008J' });
    await user.click(screen.getByRole('button', { name: 'Revoke' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Revoke key' }));
    await waitFor(() => expect(calls.some((c) => c.path.endsWith('/revoke'))).toBe(true));
    expect(calls.find((c) => c.path.endsWith('/revoke'))!.body).toEqual({});
  });
});
