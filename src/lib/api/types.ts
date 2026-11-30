// DTOs mirrored from pos-backend. Sources of truth:
//   src/modules/auth/{auth.routes.ts,auth.service.ts}  (sign-in, copied from pos-business ee9e134)
//   src/modules/platform/platform.routes.ts            (the admin API, EATINSTA_O1 plan D4)
// Dates are ISO strings as JSON carries them.

// ── envelope ──

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

// ── auth (as pos-business) ──

export interface LoginRequest {
  login: string;
  password: string;
  tenantId?: string;
}

/** One business the signed-in person works for. */
export interface Membership {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  staffId: string;
  displayName: string;
}

/**
 * What every sign-in and refresh answers (pos-backend `SessionTokens`).
 *
 * `accessToken` is null when the person works for several businesses and has
 * not picked one: an access token is always for exactly one business. The
 * admin then picks the first (`startSession` in client.ts).
 */
export interface Tokens {
  user?: { id: string; name: string };
  tenants: Membership[];
  tenantId: string | null;
  accessToken: string | null;
  accessTokenExpiresIn?: number;
  refreshToken: string;
}
export type SessionTokens = Tokens;

export interface Me {
  userId?: string;
  tenantId?: string;
  staffId?: string;
  displayName?: string;
  [k: string]: unknown;
}

/** `POST /v1/auth/otp/start`. `region` is always 'IN' here. */
export interface OtpStartRequest {
  phone: string;
  region?: string;
}

export interface OtpStartResult {
  challengeId: string;
  /** "•••• 10": the server never echoes the whole number back. */
  phoneMasked: string;
  expiresInSeconds: number;
  resendInSeconds: number;
  /** Present only when the server's SMS driver is the local log-only one. */
  devCode?: string;
}

export interface OtpVerifyRequest {
  challengeId: string;
  code: string;
  name?: string;
  businessName?: string;
  tenantId?: string;
}

/** What `verify` answers for a number that has no account. The admin never redeems it. */
export interface OtpSignupRequired {
  isNewUser: true;
  phone: string;
  signupToken: string;
  needs: string[];
}

export type OtpVerifyResult = (Tokens & { isNewUser?: boolean }) | OtpSignupRequired;

/** Discriminate on `signupToken`, not on `isNewUser` (see pos-business). */
export function needsSignupName(result: OtpVerifyResult): result is OtpSignupRequired {
  return typeof (result as OtpSignupRequired).signupToken === 'string';
}

export interface PhoneSignupRequest {
  signupToken: string;
  name: string;
  businessName?: string;
}

export interface EmailSignupRequest {
  name: string;
  email: string;
  password: string;
  businessName?: string;
}

export type GoogleSignInResult = Tokens & { isNewUser?: boolean };

export const MIN_PASSWORD_LENGTH = 8;

// ── the admin API (/v1/platform) ──

/** `GET /v1/platform/me`. */
export interface PlatformMe {
  userId: string;
  name: string;
  grantedAt: string;
}

export type KeyStatus = 'ACTIVE' | 'REVOKED';
export type KeyOrigin = 'ADMIN' | 'COMMAND';
export type Verification = 'NONE' | 'GOOGLE' | 'PHONE';
export type InstallPlatform = 'ANDROID' | 'IOS';

export interface KeySummary {
  id: string;
  /** "EIK-008J". */
  shortName: string;
  label: string;
  /** E.164, or null. */
  phone: string | null;
  note: string | null;
  status: KeyStatus;
  origin: KeyOrigin;
  issuedAt: string;
  revokedAt: string | null;
  revokedReason: string | null;
  createdAt: string;
  installCount: number;
  /** Distinct restaurants among the key's installs seen in the last 14 days. */
  activeRestaurants: number;
  lastCheckInAt: string | null;
}

export interface KeyDetail extends KeySummary {
  /** The canonical key text, "EIK1" + 138 symbols. */
  token: string;
}

export interface KeyListQuery {
  q?: string;
  status?: KeyStatus;
  page?: number;
  limit?: number;
}

export interface KeyCreate {
  label: string;
  phone?: string;
  note?: string;
}

export interface KeyRevoke {
  reason?: string;
}

export interface InstallSummary {
  id: string;
  appInstallId: string;
  key: { id: string; shortName: string; status: KeyStatus };
  restaurantId: string | null;
  restaurantName: string | null;
  ownerPhone: string | null;
  verification: Verification;
  verifiedPhone: string | null;
  verifiedEmail: string | null;
  verifiedAt: string | null;
  appVersion: string | null;
  appBuild: number | null;
  platform: InstallPlatform | null;
  osVersion: string | null;
  deviceModel: string | null;
  firstCheckInAt: string;
  lastCheckInAt: string;
  checkInCount: number;
  reportedFirstSeenAt: string | null;
  reportedLastUsedAt: string | null;
  clockSkewSeconds: number | null;
  /** Any names the app counts; open by design. */
  counts: Record<string, number>;
  consentVersion: string | null;
  reportedConsentedAt: string | null;
  consentWithdrawnAt: string | null;
  erasedByAdminAt: string | null;
}

export interface InstallCheckIn {
  receivedAt: string;
  seq: number;
  appVersion: string | null;
  reportedLastUsedAt: string | null;
  counts: Record<string, number>;
}

export interface InstallDetail extends InstallSummary {
  /** The latest 50. */
  checkIns: InstallCheckIn[];
}

export interface InstallListQuery {
  q?: string;
  verification?: Verification;
  activationKeyId?: string;
  page?: number;
  limit?: number;
}
