// The admin's response headers (security review, M6). The production build is
// also checked with curl -I (W-fix report); this pins the policy itself.

import { describe, expect, it } from 'vitest';
import { PERMISSIONS_POLICY, STRICT_TRANSPORT_SECURITY, contentSecurityPolicy, securityHeaders } from '@/lib/security-headers';

const directive = (csp: string, name: string) =>
  csp.split('; ').find((d) => d.startsWith(`${name} `))?.slice(name.length + 1).split(' ');

const headers = (over: { dev?: boolean } = {}) =>
  Object.fromEntries(securityHeaders({ apiBase: 'http://localhost:4210', ...over }).map((x) => [x.key, x.value]));

describe('security headers', () => {
  it('nothing may frame the admin, and referrers and sniffing are off', () => {
    const h = headers();
    expect(h['X-Frame-Options']).toBe('DENY');
    expect(h['Referrer-Policy']).toBe('no-referrer');
    expect(h['X-Content-Type-Options']).toBe('nosniff');
    expect(directive(h['Content-Security-Policy']!, 'frame-ancestors')).toEqual(["'none'"]);
  });

  it('fetches may reach this site and the API origin only', () => {
    const csp = contentSecurityPolicy({ apiBase: 'https://api.example.test/base' });
    expect(directive(csp, 'connect-src')).toEqual(["'self'", 'https://api.example.test']);
    expect(directive(csp, 'default-src')).toEqual(["'self'"]);
    expect(directive(csp, 'object-src')).toEqual(["'none'"]);
    expect(directive(csp, 'frame-src')).toEqual(["'none'"]);
    expect(csp).not.toContain('google');
    expect(csp).not.toContain("'unsafe-eval'");
  });

  it('pictures come from this site and from the API, which serves the photos of a store', () => {
    const csp = contentSecurityPolicy({ apiBase: 'https://api.example.test/base' });
    expect(directive(csp, 'img-src')).toEqual(["'self'", 'data:', 'blob:', 'https://api.example.test']);
  });

  it("Google's sign-in origins are allowed only when the button is configured", () => {
    const csp = contentSecurityPolicy({ apiBase: 'http://localhost:4210', googleClientId: 'x.apps.googleusercontent.com' });
    expect(directive(csp, 'script-src')).toContain('https://accounts.google.com/gsi/client');
    expect(directive(csp, 'style-src')).toContain('https://accounts.google.com/gsi/style');
    expect(directive(csp, 'frame-src')).toEqual(['https://accounts.google.com/gsi/']);
    expect(directive(csp, 'connect-src')).toEqual(["'self'", 'http://localhost:4210', 'https://accounts.google.com/gsi/']);
  });

  it("only next dev gets 'unsafe-eval'", () => {
    expect(directive(contentSecurityPolicy({ apiBase: 'http://localhost:4210', dev: true }), 'script-src')).toContain("'unsafe-eval'");
  });

  // The session is in the browser's storage by decision (M2a-R31), so a first
  // visit over http on a hostile network would hand it over. Neither site had
  // HSTS or a Permissions-Policy (the websites' security review, finding 7).
  it('a built site is HTTPS only, for two years and every subdomain', () => {
    expect(headers()['Strict-Transport-Security']).toBe('max-age=63072000; includeSubDomains');
    expect(STRICT_TRANSPORT_SECURITY).not.toContain('preload');
    // Never from next dev: localhost is http, and is not ours to pin.
    expect(headers({ dev: true })['Strict-Transport-Security']).toBeUndefined();
    expect(headers({ dev: true })['Permissions-Policy']).toBe(PERMISSIONS_POLICY);
  });

  it('every powerful feature neither site uses is denied to everyone', () => {
    const policy = headers()['Permissions-Policy']!;
    const denied = new Map(policy.split(', ').map((entry) => entry.split('=') as [string, string]));
    for (const feature of [
      'camera',
      'microphone',
      'geolocation',
      'display-capture',
      'usb',
      'serial',
      'hid',
      'bluetooth',
      'midi',
      'payment',
      'accelerometer',
      'gyroscope',
      'magnetometer',
      'ambient-light-sensor',
      'battery',
      'idle-detection',
      'screen-wake-lock',
      'xr-spatial-tracking',
      'local-fonts',
      'autoplay',
      'encrypted-media',
      'picture-in-picture',
      'gamepad',
      'browsing-topics',
    ]) {
      expect(denied.get(feature), `${feature} must be denied`).toBe('()');
    }
    // Every entry denies: nothing is allowed by accident.
    expect([...denied.values()].every((allow) => allow === '()')).toBe(true);
    // Google's sign-in iframe may ask for these, so they keep their default.
    expect(denied.has('publickey-credentials-get')).toBe(false);
    expect(denied.has('identity-credentials-get')).toBe(false);
  });
});
