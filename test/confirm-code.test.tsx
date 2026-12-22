// A protected change (pos-backend D76): the client hands 403 CONFIRM_CODE_REQUIRED to the dialog,
// which emails a code, takes it, and sends the same request again with X-Confirm-Code.

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmCodeHost, NOT_CONFIRMED } from '@/components/auth/confirm-code-dialog';
import { api, ApiError, tokenStore } from '@/lib/api/client';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

let calls: Array<{ path: string; method: string; code: string | null }>;

function stub(answer: (path: string, code: string | null) => Response) {
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const path = new URL(url).pathname;
      const code = ((init.headers ?? {}) as Record<string, string>)['x-confirm-code'] ?? null;
      calls.push({ path, method: init.method ?? 'GET', code });
      return answer(path, code);
    }),
  );
}

const required = () => json({ success: false, code: 'CONFIRM_CODE_REQUIRED', message: 'Confirm this change with the code we email you' }, 403);
const wrong = () => json({ success: false, code: 'CONFIRM_CODE_WRONG', message: 'That code is not right, or it has expired — ask for a new one' }, 403);
const sent = () => json({ success: true, data: { sentTo: 'so***@example.com', expiresInSeconds: 600, resendAfterSeconds: 30 } });

beforeEach(() => tokenStore.save({ accessToken: 'access-1' }, null));
afterEach(() => vi.unstubAllGlobals());

describe('the emailed code for a protected change', () => {
  it('asks for the code, then sends the same change again with it', async () => {
    stub((path, code) => {
      if (path === '/v1/platform/confirm-code') return sent();
      if (!code) return required();
      return code === '123456' ? json({ success: true, data: { saved: true } }) : wrong();
    });
    render(<ConfirmCodeHost />);
    let result: unknown;
    const save = api.patch('/v1/platform/server-settings', { changes: { CORS_ORIGINS: 'x' } }).then((r) => (result = r));

    expect(await screen.findByText(/so\*\*\*@example\.com/)).toBeTruthy();
    const input = screen.getByLabelText('Code');
    fireEvent.change(input, { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and save' }));
    expect(await screen.findByText(/not right/)).toBeTruthy();

    fireEvent.change(input, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and save' }));
    await act(() => save);
    expect(result).toEqual({ saved: true });
    expect(calls.filter((c) => c.path === '/v1/platform/server-settings').map((c) => c.code)).toEqual([null, '000000', '123456']);
    await waitFor(() => expect(screen.queryByLabelText('Code')).toBeNull());
  });

  it('cancel leaves the change unsaved, with a reason the screen can show', async () => {
    stub((path) => (path === '/v1/platform/confirm-code' ? sent() : required()));
    render(<ConfirmCodeHost />);
    const save = api.put('/v1/platform/payment-mode', { storePaymentMode: 'OFF' }).catch((e: unknown) => e);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    const error = (await save) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe(NOT_CONFIRMED);
  });

  it('without the dialog mounted, the refusal goes straight to the caller', async () => {
    stub(() => required());
    await expect(api.patch('/v1/platform/mail-settings', {})).rejects.toMatchObject({ code: 'CONFIRM_CODE_REQUIRED' });
  });
});
