// One function per backend route. Screens call these, never `api.get`
// directly, so a route change is a one-line edit here.

import { api, request } from './client';
import type {
  EmailSignupRequest,
  GoogleSignInResult,
  InstallDetail,
  InstallListQuery,
  InstallSummary,
  KeyCreate,
  KeyDetail,
  KeyListQuery,
  KeyRevoke,
  KeySummary,
  LoginRequest,
  Me,
  OtpStartRequest,
  OtpStartResult,
  OtpVerifyRequest,
  OtpVerifyResult,
  Paged,
  PhoneSignupRequest,
  PlatformMe,
  RestaurantDetail,
  RestaurantListQuery,
  RestaurantSummary,
  Tokens,
} from './types';
import type { Period, Section, SectionAnswer } from '@/lib/analytics/types';

// ── auth (as pos-business ee9e134) ──
//
// `signup` and `phoneSignup` are kept only because pos-business's email panel,
// copied unchanged, names `signup` in its sign-up branch. The admin renders
// that panel in sign-in mode only and its code panel never redeems a
// `signupToken`, so neither is ever called (test/auth-gate.test.tsx).

/** Every pre-auth call is `anonymous: true`: there is no token to send, and a
 *  401 from one of these must not trigger the refresh-then-sign-out dance. */
const anon = <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body, anonymous: true });

export const authApi = {
  login: (body: LoginRequest) => anon<Tokens>('/v1/auth/login', body),
  logout: () => api.post<{ loggedOut: boolean }>('/v1/auth/logout'),
  me: () => api.get<Me>('/v1/auth/me'),
  otpStart: (body: OtpStartRequest) => anon<OtpStartResult>('/v1/auth/otp/start', body),
  otpVerify: (body: OtpVerifyRequest) => anon<OtpVerifyResult>('/v1/auth/otp/verify', body),
  phoneSignup: (body: PhoneSignupRequest) => anon<Tokens>('/v1/auth/signup/phone', body),
  signup: (body: EmailSignupRequest) => anon<Tokens>('/v1/auth/signup', body),
  googleSignIn: (idToken: string) => anon<GoogleSignInResult>('/v1/auth/google', { idToken }),
};

// ── the admin API (pos-backend /v1/platform, platform admins only) ──

export const platformApi = {
  /** Who is signed in, if they are a platform admin; 403 FORBIDDEN otherwise. */
  me: () => api.get<PlatformMe>('/v1/platform/me'),

  keys: {
    /** Newest first. `q` matches the short name (with or without EIK-), the label or the phone's digits. */
    list: (q: KeyListQuery = {}, signal?: AbortSignal) =>
      api.get<Paged<KeySummary>>(
        '/v1/platform/activation-keys',
        { q: q.q, status: q.status, page: q.page, limit: q.limit },
        signal,
      ),
    get: (id: string) => api.get<KeyDetail>(`/v1/platform/activation-keys/${encodeURIComponent(id)}`),
    /** 201 with the key's text. 503 BUSY when the server has no signing key. */
    create: (body: KeyCreate) => api.post<KeyDetail>('/v1/platform/activation-keys', body),
    /** Idempotent: revoking a revoked key returns it unchanged. */
    revoke: (id: string, body: KeyRevoke = {}) =>
      api.post<KeyDetail>(`/v1/platform/activation-keys/${encodeURIComponent(id)}/revoke`, body),
  },

  installs: {
    /** Latest check-in first. `q` matches restaurant, owner phone, verified phone or email, key short name, or the start of appInstallId. */
    list: (q: InstallListQuery = {}, signal?: AbortSignal) =>
      api.get<Paged<InstallSummary>>(
        '/v1/platform/installs',
        { q: q.q, verification: q.verification, activationKeyId: q.activationKeyId, page: q.page, limit: q.limit },
        signal,
      ),
    get: (id: string) => api.get<InstallDetail>(`/v1/platform/installs/${encodeURIComponent(id)}`),
    /** "Erase personal data": the withdrawal's erasure plus erasedByAdminAt (the phone is told STOPPED). */
    erase: (id: string) => api.post<InstallDetail>(`/v1/platform/installs/${encodeURIComponent(id)}/erase`, {}),
  },

  /** Stores whose phone uploads its sales (M2a D5). The routes keep the code name "restaurants". */
  restaurants: {
    /** Latest upload first. `q` matches the store name, the owner's phone digits or email, or the start of the store ID. */
    list: (q: RestaurantListQuery = {}, signal?: AbortSignal) =>
      api.get<Paged<RestaurantSummary>>(
        '/v1/platform/restaurants',
        { q: q.q, status: q.status, page: q.page, limit: q.limit },
        signal,
      ),
    get: (id: string) => api.get<RestaurantDetail>(`/v1/platform/restaurants/${encodeURIComponent(id)}`),
    /** "Erase sales data" (on an emailed request): every Ds row of the store; the ID and the dates stay. */
    erase: (id: string) => api.post<RestaurantDetail>(`/v1/platform/restaurants/${encodeURIComponent(id)}/erase`, {}),
    /** Revoke one phone's sales token at once; a revoked uploader stops the store's upload. */
    revokeDevice: (id: string, syncDeviceId: string) =>
      api.post<RestaurantDetail>(
        `/v1/platform/restaurants/${encodeURIComponent(id)}/devices/${encodeURIComponent(syncDeviceId)}/revoke`,
        {},
      ),
    /** One section of the store's analytics (D5), for `period`; any ACTIVE store. The same answer Insights gets. */
    analytics: <S extends Section>(id: string, section: S, period: Period, signal?: AbortSignal) =>
      api.get<SectionAnswer<S>>(
        `/v1/platform/restaurants/${encodeURIComponent(id)}/analytics/${encodeURIComponent(section)}`,
        { period },
        signal,
      ),
  },
};
