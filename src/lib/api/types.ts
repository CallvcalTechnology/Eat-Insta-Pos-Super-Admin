// DTOs mirrored from pos-backend. Sources of truth:
//   src/modules/auth/{auth.routes.ts,auth.service.ts}  (sign-in, copied from pos-business ee9e134)
//   src/modules/platform/platform.routes.ts            (the admin API, EATINSTA_O1 plan D4)
//   src/modules/platform/restaurants.read.ts           (stores, EATINSTA_M2A_INSIGHTS_PLAN D4/D5)
// Dates are ISO strings as JSON carries them. A business date is the integer
// yyyymmdd (20261212). Money is integer paise.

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

/** What a console role may open (pos-backend src/modules/platform/capabilities.ts). */
export type AdminCapability = 'stores' | 'installs' | 'keys' | 'audit' | 'health' | 'team' | 'settings';

export interface AdminRoleRef {
  id: string;
  key: string;
  name: string;
  /** "#rrggbb". */
  color: string;
  isSuperAdmin: boolean;
}

/** `GET /v1/platform/me`. */
export interface PlatformMe {
  userId: string;
  name: string;
  email: string | null;
  phone: string | null;
  grantedAt: string;
  role: AdminRoleRef;
  permissions: AdminCapability[];
}

// ── Admin Management ──

export type AdminStatus = 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'REMOVED';

export interface AdminUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: AdminRoleRef;
  status: AdminStatus;
  lastActiveAt: string | null;
  addedAt: string;
  isYou: boolean;
}

export interface AdminListQuery {
  q?: string;
  status?: AdminStatus;
  roleId?: string;
  page?: number;
  limit?: number;
}

export interface AdminInvite {
  name: string;
  phone: string;
  roleId: string;
}

export interface AdminCreate {
  name: string;
  email: string;
  password: string;
  roleId: string;
}

export interface AdminUpdate {
  roleId?: string;
  status?: 'ACTIVE' | 'SUSPENDED';
}

/** A console role, or a store role template: the same shape, with their own permission codes. */
export interface RoleCard {
  id: string;
  key: string;
  name: string;
  description: string | null;
  color: string;
  permissions: string[];
  isSystem: boolean;
  /** Console roles only. */
  isSuperAdmin?: boolean;
  adminCount?: number;
  /** Store role templates only. */
  isOwner?: boolean;
  deletedAt: string | null;
}

export interface RoleBoard {
  roles: RoleCard[];
  permissions: Array<{ key: string; label: string; description?: string }>;
}

export interface RoleSave {
  name?: string;
  description?: string | null;
  permissions?: string[];
}

export type AuditCategory = 'MEMBER' | 'ROLE' | 'SETTINGS' | 'SECURITY' | 'STORE' | 'INSTALL' | 'KEY' | 'SYSTEM';

export interface AuditEntry {
  id: string;
  at: string;
  actorName: string;
  category: AuditCategory;
  action: string;
  entityType: string;
  entityId: string | null;
  entityLabel: string;
  changes: Array<{ field: string; before: string | null; after: string | null }>;
  ipAddress: string | null;
}

export interface AuditQuery {
  q?: string;
  category?: AuditCategory;
  /** Only what other people did. */
  others?: boolean;
  page?: number;
  limit?: number;
}

export type StatusClass = '2xx' | '4xx' | '5xx';

export interface ApiLogEntry {
  id: string;
  at: string;
  method: string;
  path: string;
  status: number;
  latencyMs: number;
  actorName: string | null;
  ipAddress: string | null;
}

export interface ApiLogQuery {
  q?: string;
  status?: StatusClass;
  page?: number;
  limit?: number;
}

export type ServerLogLevel = 'info' | 'warn' | 'error';

export interface ServerLogLine {
  id: number;
  at: string;
  level: ServerLogLevel;
  service: string;
  message: string;
}

export interface AdminSettings {
  sessionHours: number;
  /** Null: kept forever. */
  auditRetentionDays: number | null;
  apiLogRetentionDays: number;
  updatedAt: string;
}

export type AdminSettingsChange = Partial<Omit<AdminSettings, 'updatedAt'>>;

// ── keys, installs, stores ──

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
  /**
   * The store whose ID is this install's restaurantId, if that store uploads
   * (M2a B6). Optional so an install page still renders against a server from
   * before M2a, which does not send it.
   */
  syncRestaurant?: InstallStore | null;
}

/** `InstallSummary.syncRestaurant`: enough to link an install to its store. */
export interface InstallStore {
  id: string;
  /** Empty once the store is erased. */
  name: string;
  status: SyncRestaurantStatus;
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

// ── stores (/v1/platform/restaurants, EATINSTA_M2A_INSIGHTS_PLAN D5) ──
//
// The routes keep the code name "restaurants"; every word on screen is "store"
// (the owner's answer (a)).

export type SyncRestaurantStatus = 'ACTIVE' | 'ERASED';
export type SyncDeviceStatus = 'ACTIVE' | 'REPLACED' | 'REVOKED';
export type SyncErasedBy = 'OWNER' | 'ADMIN';
/** ERASED: the store is erased; STOPPED: `uploadStoppedAt` is set; else ON. */
export type UploadStatus = 'ON' | 'STOPPED' | 'ERASED';

/** The store's current uploading phone (`uploaderDeviceId`'s SyncDevice). */
export interface RestaurantUploader {
  syncDeviceId: string;
  /** The phone's own sync device ID. */
  deviceId: string;
  /** O1's Install.id that adopted it (an install page's ID). */
  installId: string;
  status: SyncDeviceStatus;
  lastHelloAt: string | null;
  lastPushAt: string | null;
  appVersion: string | null;
  appBuild: number | null;
  clockSkewSeconds: number | null;
}

export interface RestaurantSummary {
  /** The phone's business ID. */
  id: string;
  /** The business profile's trade name; empty once erased. */
  name: string;
  status: SyncRestaurantStatus;
  tenant: { id: string; name: string };
  owner: { userId: string; name: string; phone: string | null; email: string | null };
  adoptedAt: string;
  uploadStatus: UploadStatus;
  uploader: RestaurantUploader | null;
  /**
   * The latest push of ANY of the store's phones, or null before the first
   * (pos-backend's addition to D5). This is what "latest upload first" sorts
   * on and what Insights' own subtitle says, so it is what "Last upload"
   * shows: a store whose uploader was replaced (M2a-R18) has its last upload
   * on the phone that was replaced, and `uploader.lastPushAt` would read older
   * than the sort order (the websites' security review, finding 2).
   */
  lastUploadAt: string | null;
  /** The lowest and highest invoice business date held (yyyymmdd), or null when none. */
  dataFrom: number | null;
  dataTo: number | null;
  last30: { bills: number; netMinor: number };
  figures: { checked: number; mismatched: number };
  /**
   * Not in D5's summary (only in the detail). Read when the list carries them,
   * so an erased store can say who erased it there too.
   */
  erasedAt?: string | null;
  erasedBy?: SyncErasedBy | null;
}

/** One phone of a store with a device token (D4 SyncDevice; the secret's hash never leaves the server). */
export interface RestaurantDevice {
  syncDeviceId: string;
  deviceId: string;
  installId: string;
  userId: string;
  status: SyncDeviceStatus;
  copyId: string;
  /** The highest revision the server holds from this phone. */
  receivedMark: number;
  rowsReceived: number;
  /** Rows that arrived with a value the scope blanks (M2a-R2). */
  rowsScrubbed: number;
  rowsParked: number;
  issuedAt: string;
  replacedAt: string | null;
  revokedAt: string | null;
  /** REVOKED_BY_ADMIN, CONSENT_WITHDRAWN, ERASED_BY_ADMIN, OWNER_CHANGED or REPLACED_EXPIRED. */
  revokedReason: string | null;
  lastHelloAt: string | null;
  lastPushAt: string | null;
  clockSkewSeconds: number | null;
  appVersion: string | null;
  appBuild: number | null;
  contractVersion: number | null;
}

/** One business date's figures, as the phone sends them to /v1/sync/figures and the server computes them (D3, D5). */
export interface DayFigures {
  businessDate: number;
  bills: number;
  billedMinor: number;
  refundsMinor: number;
  netMinor: number;
  taxMinor: number;
  paymentsByKind: Record<string, number>;
  billsByType: Record<string, number>;
  series: { seriesId: string; prefix?: string; highestNumber: number; bills: number }[];
  /** Rows of each of the ten fact tables with this business date. */
  facts: Record<string, number>;
  /** Server side only: the counting versions' lineCount exceeds their lines. */
  linesShort?: boolean;
}

/** The last figure check of one business date (D4 SyncFigureCheck). */
export interface FigureCheck {
  businessDate: number;
  match: boolean;
  phone: DayFigures;
  server: DayFigures;
  checkedAt: string;
}

/** Parked rows, counted by reason. The rows themselves never leave the server. */
export interface ParkedCount {
  reason: string;
  count: number;
}

export interface RestaurantDetail extends RestaurantSummary {
  devices: RestaurantDevice[];
  /** The latest 35, newest first. */
  figureChecks: FigureCheck[];
  parked: ParkedCount[];
  erasedAt: string | null;
  erasedBy: SyncErasedBy | null;
}

export interface RestaurantListQuery {
  q?: string;
  status?: SyncRestaurantStatus;
  page?: number;
  limit?: number;
}
