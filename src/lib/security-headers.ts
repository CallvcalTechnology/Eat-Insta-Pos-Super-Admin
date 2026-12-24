// The admin's response headers (security review, M6). Imported by next.config.ts,
// so no '@/' imports here.
//
// The Content-Security-Policy allows only this site, pos-backend's origin (for
// fetch, and for the shop photos it serves) and, when the Google button is
// configured, Google Identity Services' documented origins (client script, its
// stylesheet, its iframe and its fetches). Nothing may frame the admin.
//
// `script-src` keeps 'unsafe-inline': the App Router writes its page data as
// inline <script> tags, and the only way to drop it is a per-request nonce
// (a proxy plus fully dynamic rendering, giving up the prerendered shell).
// 'unsafe-eval' is added only for `next dev`, which needs it.

export interface CspInput {
  /** NEXT_PUBLIC_API_BASE; its origin is allowed for fetch and pictures. */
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
    // A media host the server is moved to (its MEDIA_PUBLIC_BASE_URL) has to be named here too.
    ['img-src', ["'self'", 'data:', 'blob:', api]],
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

/**
 * HTTPS from the first visit on. The session lives in the browser's storage by
 * decision (M2a-R31), so one answer served over `http://` on a hostile network
 * is enough to take it; this makes the browser refuse to ask over `http://`
 * again for two years, subdomains included.
 *
 * NOT `preload`: that is a submission to a list built into browsers, and a
 * promise that every present and future subdomain is HTTPS. It is the owner's
 * decision about the domain, not this file's.
 */
export const STRICT_TRANSPORT_SECURITY = 'max-age=63072000; includeSubDomains';

/**
 * Every powerful browser feature neither site uses, switched off — for these
 * pages and for anything they frame. Both sites are tables, charts and a
 * sign-in button: no camera, no microphone, no location, no sensors, no
 * payment, no device port, nothing to play, and no interest in the viewer's
 * topics. An empty allow-list `()` means "nobody, not even this origin".
 *
 * Left out on purpose: `publickey-credentials-get` and
 * `identity-credentials-get`, whose default allow-list is already `self` and
 * which Google Identity Services' own iframe may ask for. A feature a browser
 * does not know is ignored, so naming one costs nothing.
 */
export const PERMISSIONS_POLICY = [
  'accelerometer',
  'ambient-light-sensor',
  'autoplay',
  'battery',
  'bluetooth',
  'browsing-topics',
  'camera',
  'display-capture',
  'encrypted-media',
  'gamepad',
  'geolocation',
  'gyroscope',
  'hid',
  'idle-detection',
  'local-fonts',
  'magnetometer',
  'microphone',
  'midi',
  'payment',
  'picture-in-picture',
  'screen-wake-lock',
  'serial',
  'usb',
  'xr-spatial-tracking',
]
  .map((feature) => `${feature}=()`)
  .join(', ');

export function securityHeaders(input: CspInput): { key: string; value: string }[] {
  return [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(input) },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'no-referrer' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    // Not from `next dev`: a browser ignores HSTS from an http origin anyway,
    // and a developer's own machine is not something to pin to https.
    ...(input.dev ? [] : [{ key: 'Strict-Transport-Security', value: STRICT_TRANSPORT_SECURITY }]),
    { key: 'Permissions-Policy', value: PERMISSIONS_POLICY },
  ];
}
