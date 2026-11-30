// The admin's response headers (security review, M6). Imported by next.config.ts,
// so no '@/' imports here.
//
// The Content-Security-Policy allows only this site, pos-backend's origin (for
// fetch) and, when the Google button is configured, Google Identity Services'
// documented origins (client script, its stylesheet, its iframe and its
// fetches). Nothing may frame the admin.
//
// `script-src` keeps 'unsafe-inline': the App Router writes its page data as
// inline <script> tags, and the only way to drop it is a per-request nonce
// (a proxy plus fully dynamic rendering, giving up the prerendered shell).
// 'unsafe-eval' is added only for `next dev`, which needs it.

export interface CspInput {
  /** NEXT_PUBLIC_API_BASE; its origin is allowed for fetch. */
  apiBase: string;
  /** NEXT_PUBLIC_GOOGLE_CLIENT_ID; Google's origins only when set. */
  googleClientId?: string;
  dev?: boolean;
}

const GIS = {
  script: 'https://accounts.google.com/gsi/client',
  style: 'https://accounts.google.com/gsi/style',
  frame: 'https://accounts.google.com/gsi/',
  connect: 'https://accounts.google.com/gsi/',
};

export function contentSecurityPolicy({ apiBase, googleClientId, dev = false }: CspInput): string {
  const api = new URL(apiBase).origin;
  const google = Boolean(googleClientId);
  const directives: [string, string[]][] = [
    ['default-src', ["'self'"]],
    ['script-src', ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : []), ...(google ? [GIS.script] : [])]],
    ['style-src', ["'self'", "'unsafe-inline'", ...(google ? [GIS.style] : [])]],
    ['img-src', ["'self'", 'data:', 'blob:']],
    ['font-src', ["'self'"]],
    ['connect-src', ["'self'", api, ...(google ? [GIS.connect] : [])]],
    ['frame-src', google ? [GIS.frame] : ["'none'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', ["'none'"]],
  ];
  return directives.map(([name, values]) => `${name} ${values.join(' ')}`).join('; ');
}

export function securityHeaders(input: CspInput): { key: string; value: string }[] {
  return [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(input) },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'no-referrer' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
  ];
}
