// The message we send a restaurant with its key, and the WhatsApp link that
// carries it. The message is pinned to the shared vectors file: the app's
// reader is tested against the same bytes (P1), so a message the admin makes
// is one the app reads.

import { describe, expect, it } from 'vitest';
import vectors from './fixtures/activation-key-vectors.json';
import { shareMessage, whatsAppLink } from '@/lib/share-message';

const canonical = vectors.valid[0]!;
const whatsApp = vectors.valid.find((v) => v.name === 'inside the WhatsApp message')!;

describe('shareMessage', () => {
  it("the share message is the vectors file's WhatsApp message, byte for byte", () => {
    expect(canonical.shortName).toBe('EIK-008J');
    const message = shareMessage({ shortName: canonical.shortName!, token: canonical.text });
    expect(message).toBe(whatsApp.input);
    // and the app reads the key back out of it
    expect(whatsApp.text).toBe(canonical.text);
  });

  it('the share message names the app\'s buttons, byte for byte with the vectors file', () => {
    // Answer (a): "store" in every text a user reads; the first-run buttons are "Set up a new store", then "Use key".
    const message = shareMessage({ shortName: canonical.shortName!, token: canonical.text });
    expect(message).toBe(whatsApp.input);
    expect(message).toContain('tap "Set up a new store", then "Use key"');
    expect(message).not.toMatch(/restaurant/i);
  });

  it('carries no WhatsApp formatting character around the key', () => {
    const message = shareMessage({ shortName: 'EIK-008J', token: canonical.text });
    const line = message.split('\n')[2];
    expect(line).toBe(canonical.text);
    expect(message).not.toMatch(/[*_~`]/);
  });
});

describe('whatsAppLink', () => {
  it('the WhatsApp link carries the digits and the encoded message', () => {
    const text = shareMessage({ shortName: 'EIK-008J', token: canonical.text });
    const link = whatsAppLink('+919999900001', text);
    expect(link).toBe(`https://wa.me/919999900001?text=${encodeURIComponent(text)}`);
    const url = new URL(link);
    expect(url.origin).toBe('https://wa.me');
    expect(url.pathname).toBe('/919999900001');
    expect(url.searchParams.get('text')).toBe(text);
    // Newlines and quotes survive the trip.
    expect(link).toContain('%0A%0A');
    expect(link).toContain('%22Set%20up%20a%20new%20store%22');
  });

  it('without a phone, the link lets WhatsApp ask whom to send it to', () => {
    const link = whatsAppLink(null, 'hello there');
    expect(link).toBe('https://wa.me/?text=hello%20there');
    expect(whatsAppLink('', 'x')).toBe('https://wa.me/?text=x');
    expect(whatsAppLink(undefined, 'x')).toBe('https://wa.me/?text=x');
  });
});
