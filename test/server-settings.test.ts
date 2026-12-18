// Server Settings: the form sends only what changed, never a blank secret, and the page is for a
// Super Admin only in the sidebar.

import { describe, expect, it } from 'vitest';
import type { ServerSetting } from '@/lib/api/types';
import { navFor } from '@/lib/nav';
import { initialDraft, serverChange } from '@/lib/server-settings';

const base = { help: '', hint: null, unreadable: false, defaultText: null, generated: false, pending: false, updatedAt: null };
const settings: ServerSetting[] = [
  { ...base, name: 'RAZORPAY_KEY_ID', label: 'Key ID', kind: 'text', secret: false, value: 'rzp_test_1', saved: true },
  { ...base, name: 'RAZORPAY_KEY_SECRET', label: 'Key secret', kind: 'secret', secret: true, value: null, saved: true, hint: 'abcd' },
  { ...base, name: 'CORS_ORIGINS', label: 'Origins', kind: 'list', secret: false, value: null, saved: false },
];

describe('server settings form', () => {
  it('sends nothing untouched, and keeps a saved secret when its field stays empty', () => {
    expect(serverChange(settings, initialDraft(settings))).toEqual({});
  });

  it('sends a changed value, a new secret, and null to clear', () => {
    const d = initialDraft(settings);
    d.RAZORPAY_KEY_ID = { text: 'rzp_test_2', clear: false };
    d.RAZORPAY_KEY_SECRET = { text: ' new-secret ', clear: false };
    d.CORS_ORIGINS = { text: 'https://a.example', clear: false };
    expect(serverChange(settings, d)).toEqual({ RAZORPAY_KEY_ID: 'rzp_test_2', RAZORPAY_KEY_SECRET: 'new-secret', CORS_ORIGINS: 'https://a.example' });
    const c = initialDraft(settings);
    c.RAZORPAY_KEY_SECRET = { text: '', clear: true };
    c.CORS_ORIGINS = { text: '', clear: true }; // not saved: nothing to clear
    expect(serverChange(settings, c)).toEqual({ RAZORPAY_KEY_SECRET: null });
  });

  it('shows Server Settings to a Super Admin only', () => {
    const labels = (superAdmin: boolean) =>
      navFor(['settings'], superAdmin).flatMap((e) => ('children' in e ? e.children : [e])).map((i) => i.label);
    expect(labels(false)).not.toContain('Server Settings');
    expect(labels(true)).toContain('Server Settings');
  });
});
