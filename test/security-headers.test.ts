// The admin's response headers (security review, M6). The production build is
// also checked with curl -I (W-fix report); this pins the policy itself.

import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, securityHeaders } from '@/lib/security-headers';

const directive = (csp: string, name: string) =>
  csp.split('; ').find((d) => d.startsWith(`${name} `))?.slice(name.length + 1).split(' ');

describe('security headers', () => {
  it('nothing may frame the admin, and referrers and sniffing are off', () => {
    const h = Object.fromEntries(securityHeaders({ apiBase: 'http://localhost:4210' }).map((x) => [x.key, x.value]));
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
});
