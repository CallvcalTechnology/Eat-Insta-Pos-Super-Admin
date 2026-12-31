// DTOs mirrored from pos-backend. Sources of truth:
//   src/modules/auth/{auth.routes.ts,auth.service.ts}  (Google sign-in)
//   src/modules/platform/platform.routes.ts            (the admin API, EATINSTA_O1 plan D4)
//   src/modules/platform/restaurants.read.ts           (stores, EATINSTA_M2A_INSIGHTS_PLAN D4/D5)
// Dates are ISO strings as JSON carries them. A business date is the integer
// yyyymmdd (20261212). Money is integer paise.

import type { AuthenticationResponseJSON } from '@simplewebauthn/browser';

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

// ── auth: Google only (EATINSTA_O2_GOOGLE_ONLY_PLAN, O2-R1) ──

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
  /** Absent when the server put it in the HttpOnly session cookie (client.ts). */
  refreshToken?: string;
}
export type SessionTokens = Tokens;

export interface Me {
  userId?: string;
  tenantId?: string;
  staffId?: string;
  displayName?: string;
  [k: string]: unknown;
}

/** `POST /v1/auth/google`, the one account path (O2-R1). The admin always
 *  sends `signInOnly: true` (O2-R7): nothing is created by signing in. */
export interface GoogleSignInRequest {
  idToken: string;
  signInOnly: true;
}

export type GoogleSignInResult = Tokens & { isNewUser?: boolean };

// ── the admin API (/v1/platform) ──

/** What a console role may open (pos-backend src/modules/platform/capabilities.ts). */
export type AdminCapability =
  | 'overview'
  | 'businesses'
  | 'users'
  | 'installs'
  | 'keys'
  | 'analytics'
  | 'audit'
  | 'health'
  | 'team'
  | 'settings'
  | 'subscriptions'
  | 'marketing'
  | 'ai'
  | 'events'
  | 'apps';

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

/** By the email address of their Google account: the one way in. */
export interface AdminInvite {
  name: string;
  email: string;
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

export type AuditCategory = 'MEMBER' | 'ROLE' | 'SETTINGS' | 'SECURITY' | 'STORE' | 'INSTALL' | 'KEY' | 'SYSTEM' | 'BUSINESS' | 'USER' | 'MARKETING';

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

/** One of this console's own requests; or a phone's or a website's that failed or took a second or more. */
export interface ApiLogEntry {
  id: string;
  at: string;
  method: string;
  path: string;
  status: number;
  latencyMs: number;
  /** Which of our apps sent it (X-Client-App, backend D85); null for this console, a website or an older app. */
  clientApp: string | null;
  actorName: string | null;
  ipAddress: string | null;
}

export interface ApiLogQuery {
  q?: string;
  status?: StatusClass;
  /** Exact app name, as CLIENT_APPS lists it. */
  app?: string;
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

/** The shops that may save their data here once a day (pos-backend D82, data-copy-admin.ts). */
export type DataCopyMode = 'OFF' | 'CHOSEN' | 'ALL';

export interface DataCopySettings {
  /** False: the server has no key to lock PINs with, so the daily copy must stay OFF. */
  available: boolean;
  mode: DataCopyMode;
  everyHours: number;
  /** "Back up now" a shop may ask for each day; the automatic copy is not counted. */
  manualBackupsPerDay: number;
  /** `all`: the active app businesses. `chosen`: those we opened it for, one by one. */
  shops: { all: number; chosen: number; yes: number; no: number; saved: number };
}

export type DataCopySettingsChange = Partial<Pick<DataCopySettings, 'mode' | 'everyHours' | 'manualBackupsPerDay'>>;

/** One of the signed-in admin's passkeys (pos-backend D93). */
export interface Passkey {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
}

/** GET /v1/platform/passkeys. `allowed`: this account may have passkeys at all. */
export interface PasskeyList {
  allowed: boolean;
  passkeys: Passkey[];
}

/** What a passkey prompt starts from; `challengeId` goes back with the answer. */
export interface PasskeyPrompt<O> {
  challengeId: string;
  options: O;
}

export interface PasskeyAnswer {
  challengeId: string;
  response: AuthenticationResponseJSON;
}

/** GET /v1/platform/test-emails (pos-backend D83): an address that signs in with a fixed code, and gets no mail. */
export interface TestEmail {
  id: string;
  email: string;
  /** null when it was saved under another settings key: set it again. */
  code: string | null;
  note: string | null;
  /** Locked after 5 wrong codes, until this time. */
  lockedUntil: string | null;
  lastUsedAt: string | null;
  hasAccount: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TestEmailCreate {
  email: string;
  code: string;
  note?: string | null;
}

export type TestEmailChange = { code?: string; note?: string | null };

/** POST /v1/platform/confirm-code: a code for a protected change went to the admin's email (D76). */
export interface ConfirmCodeAnswer {
  /** The address, masked: "so***@gmail.com". */
  sentTo: string;
  expiresInSeconds: number;
  resendAfterSeconds: number;
  /** A development server with no mail only: the code itself. */
  devCode?: string;
}

/** One server setting (GET /v1/platform/server-settings). A secret's value is never sent back. */
export interface ServerSetting {
  name: string;
  label: string;
  help: string;
  kind: 'text' | 'list' | 'url' | 'number' | 'bool' | 'secret' | 'pem' | 'json';
  secret: boolean;
  /** A change needs the code emailed to the admin (pos-backend D76). Older servers: absent. */
  guarded?: boolean;
  /** Plain settings only. */
  value: string | null;
  saved: boolean;
  /** A secret's last four characters, or a JSON key's service account address. */
  hint: string | null;
  unreadable: boolean;
  defaultText: string | null;
  generated: boolean;
  /** Saved after the server started: applies on restart. */
  pending: boolean;
  updatedAt: string | null;
}

export type ServerSettingGroupId = 'security' | 'web' | 'google' | 'apple' | 'googlePlay' | 'razorpay' | 'email' | 'installs' | 'sync' | 'backup' | 'storage' | 'images';
export type ServerSettingTestable = 'razorpay' | 'apple' | 'googlePlay';

export interface ServerSettings {
  bootedAt: string;
  restartPending: boolean;
  canRestart: boolean;
  key: { source: 'env' | 'file' | 'derived'; file: string | null };
  groups: Array<{
    id: ServerSettingGroupId;
    label: string;
    description: string;
    testable: boolean;
    lastTest: { at: string; ok: boolean; error: string | null } | null;
    settings: ServerSetting[];
  }>;
}

/** NAME → new value, or null to clear it. Names left out are kept. */
export type ServerSettingsChange = Record<string, string | null>;

export type MailProvider = 'SES' | 'SMTP';
export type SmtpSecurity = 'TLS' | 'STARTTLS' | 'NONE';

/** How the server sends email (GET /v1/platform/mail-settings): SMTP or Amazon SES. Secrets are never sent back. */
export interface MailSettings {
  enabled: boolean;
  provider: MailProvider;
  fromEmail: string | null;
  fromName: string | null;
  replyTo: string | null;
  region: string | null;
  /** Last 4 characters of the saved access key ID; null: the server's own AWS role is used. */
  accessKeyIdEnding: string | null;
  secretSaved: boolean;
  /** The saved secret can't be opened on this server (its key changed): enter it again. */
  secretUnreadable: boolean;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpSecurity: SmtpSecurity;
  smtpUser: string | null;
  smtpPasswordSaved: boolean;
  smtpPasswordUnreadable: boolean;
  /** What sends mail right now. */
  sendingWith: 'SES' | 'SMTP' | 'SMTP_ENV' | 'NONE';
  lastTest: { at: string; ok: boolean; error: string | null; note?: string | null } | null;
  updatedAt: string;
}

export interface MailSettingsChange {
  enabled?: boolean;
  provider?: MailProvider;
  fromEmail?: string | null;
  fromName?: string | null;
  replyTo?: string | null;
  region?: string | null;
  /** Null removes the saved key and secret. */
  accessKeyId?: string | null;
  /** Left out keeps the saved secret. */
  secretAccessKey?: string;
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpSecurity?: SmtpSecurity;
  /** Null removes the saved user and password. */
  smtpUser?: string | null;
  /** Left out keeps the saved password. */
  smtpPassword?: string;
}

// ── the dashboard ──

export type CountMetric = 'businesses' | 'users' | 'staff';
export type Metric = CountMetric | 'bills' | 'sales';
export type Granularity = 'daily' | 'weekly' | 'monthly';

export interface Kpi {
  value: number;
  /** New in the last 30 days; null for a figure that is itself a 30-day one. */
  added: number | null;
  /** Percent against the 30 days before; null with nothing to compare with. */
  delta: number | null;
  /** The last 15 days. */
  series: number[];
}

export interface OverviewStats {
  days: number;
  kpis: Record<Metric, Kpi>;
  /** `businessesSelling`: those whose sales reach us, so every one of them can be online. */
  now: { businessesOnline: number; businessesSelling: number; billsToday: number; netTodayMinor: number; phonesToday: number; sessions: number };
  attention: {
    suspendedBusinesses: number;
    blockedUsers: number;
    stoppedBusinesses: number;
    silentBusinesses: number;
    mismatchedBusinesses: number;
  };
}

/** Dates are yyyymmdd, both included. */
export interface SeriesPoint {
  from: number;
  to: number;
  value: number;
}

export interface OverviewSeries {
  metric: Metric;
  granularity: Granularity;
  points: SeriesPoint[];
}

export interface Share {
  key: string;
  name: string;
  value: number;
  isOther?: boolean;
}

export interface TopBusiness {
  id: string;
  name: string;
  /** An app business's owner; null for a web one. */
  owner: string | null;
  bills: number;
  netMinor: number;
}

export interface OverviewBreakdown {
  businessesByStatus: Share[];
  businessesByCategory: Share[];
  businessesByState: Share[];
  usersBySignIn: Share[];
  topBusinesses: TopBusiness[];
}

export interface Analytics {
  last30: { netMinor: number; bills: number; averageBillMinor: number; businessesSelling: number; businesses: number };
  sales: SeriesPoint[];
  bills: SeriesPoint[];
  /** The last 15 months. */
  growth: Array<{ from: number; to: number; businesses: number; users: number }>;
  salesByCategory: Share[];
  topBusinesses: TopBusiness[];
}

export type LiveState = 'ONLINE' | 'QUIET' | 'SILENT' | 'STOPPED';

export interface LiveBusiness {
  id: string;
  kind: BusinessKind;
  name: string;
  owner: string | null;
  state: LiveState;
  /** Null for an app business whose sales were erased meanwhile. */
  businessDate: number | null;
  billsToday: number;
  netTodayMinor: number;
  /** Phones sending its sales; null for a web business. */
  phones: number | null;
  lastSaleAt: string | null;
}

export interface LiveQuery {
  q?: string;
  state?: Exclude<LiveState, 'QUIET'>;
  page?: number;
  limit?: number;
}

export interface LiveBusinesses extends Paged<LiveBusiness> {
  now: { online: number; businesses: number; billsToday: number; netTodayMinor: number };
}

export type HealthState = 'OK' | 'OFF' | 'DOWN';

export interface SystemHealth {
  checkedAt: string;
  services: Array<{ id: string; name: string; state: HealthState; detail: string; latencyMs: number | null }>;
  server: { environment: string; startedAt: string; node: string; memoryMb: number };
  /** Of the last 24 hours in the API log (ApiLogEntry), so not every request. */
  api: {
    requests: number;
    clientErrors: number;
    serverErrors: number;
    /** Answers that took a second or more; missing from a server without D82. */
    slow?: number;
    hours: Array<{ startsAt: string; requests: number; serverErrors: number }>;
    slowest: Array<{ id: string; at: string; method: string; path: string; status: number; latencyMs: number }>;
  };
}

// ── businesses (pos-backend business-list.read.ts, business-detail.read.ts) ──

export type BusinessStatus = 'TRIAL' | 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
/** NOT_STARTED: an active one our admin made that no phone has started; ACTIVE leaves those out. */
export type BusinessStatusFilter = BusinessStatus | 'NOT_STARTED';
/** Made in the Eatinsta IQ app, or on the web. */
export type BusinessKind = 'APP' | 'WEB';

/** What an app business saves here once a day (pos-backend D82, data-copy-admin.ts). */
export interface CopyStatus {
  /** When all that its phone had was last held here; null before the first time. */
  savedAt: string | null;
  /** The first copy was whole once. */
  complete: boolean;
  /** Its owner's, on the phone; null until they answer. */
  answer: 'YES' | 'NO' | null;
  /** The daily copy is open to it. */
  on: boolean;
  /** LATE: its phones are in use, but nothing was saved for 3 days. SHORT: records are missing here. */
  warning: 'LATE' | 'SHORT' | null;
}

export interface CopyDetail extends CopyStatus {
  mode: DataCopyMode;
  /** We opened it for this shop, which counts while the mode is CHOSEN. */
  chosen: boolean;
  answeredAt: string | null;
  erasedAt: string | null;
  /** Null when nothing is held. */
  held: {
    /** The last business day that is in it as a whole: 20261223. */
    throughDay: number | null;
    listsWhole: boolean;
    /** Records by the phone's own table, removed ones included. */
    counts: Record<string, number>;
    orders: number;
    bills: number;
    stockItems: number;
    /** Records that could not be read when they came. */
    skipped: number;
    checkFailedAt: string | null;
    /** The phone that saves: its page (/installs/:id), when it still has one. */
    installId: string;
    devicePrefix: string;
    appVersion: string;
    appBuild: number;
    startedAt: string;
  } | null;
}

export type CopyFilter = 'saved' | 'notSaved' | 'notAnswered' | 'no' | 'warning';

export interface BusinessSummary {
  id: string;
  kind: BusinessKind;
  /** Empty for an app business whose details were erased. */
  name: string;
  status: BusinessStatus;
  statusReason: string | null;
  statusChangedAt: string | null;
  statusChangedBy: string | null;
  createdAt: string;
  /** App: whoever signed in on it, or until then the user of its key (`ownerVerified`). */
  owner: { userId: string; name: string; email: string | null; phone: string | null } | null;
  contactPhone: string | null;
  type: { category: string; type: string } | null;
  place: string | null;
  /** App: "EB-XXXX-XXXX". */
  businessKey: string | null;
  /** App: its own key (pos-backend D81), else the one its latest phone checked in with. */
  activationKey: { id: string; shortName: string; status: KeyStatus } | null;
  /** App: the devices that checked in with it. */
  devices: number | null;
  members: number | null;
  /** Web only. */
  outlets: number | null;
  lastBackupAt: string | null;
  /** App only; missing from a server without D82. */
  dataCopy?: CopyStatus | null;
  /** App: whether its phones' sales reach us; NONE when they never have. */
  salesUpload: UploadStatus | 'NONE' | null;
  last30: { bills: number; netMinor: number };
  lastActiveAt: string | null;
  detailsErasedAt: string | null;
  /** App: our admin made it, and no phone has used its key yet. */
  notStarted: boolean;
  /** Its owner has signed in on it; always so on the web. */
  ownerVerified: boolean;
}

export interface BusinessDevice {
  /** The device's own page (/installs/:id). */
  id: string;
  deviceModel: string | null;
  platform: InstallPlatform | null;
  osVersion: string | null;
  appVersion: string | null;
  appBuild: number | null;
  /** Which of our apps it runs (X-Client-App, backend D85). */
  clientApp: string | null;
  device: DeviceDetails | null;
  /** Where its last check-in came from. */
  place: IpPlace | null;
  verification: Verification;
  keyShortName: string;
  firstCheckInAt: string;
  lastCheckInAt: string;
}

export interface PinReset {
  id: string;
  reason: string | null;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
  cancelledAt: string | null;
  open: boolean;
}

export interface StoreDay {
  closed: boolean;
  slots: [string, string][];
}

/** What an app business's phones told us. Never a PIN, a PIN hash or a backup passphrase. */
export interface AppBusinessPart {
  legalName: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  gstRegistration: string | null;
  fssaiNo: string | null;
  timezone: string | null;
  currency: string | null;
  // These five, and `dataCopy`: missing from a server without D82.
  description?: string | null;
  cuisines?: string[];
  /** Seven days, Monday first, each slot from and to as "HH:mm". Null when the phone never sent them. */
  hours?: StoreDay[] | null;
  /** mainHours, noMainHours, temporarilyClosed or permanentlyClosed. */
  hoursStatus?: string | null;
  /** Public pictures: their addresses. */
  photos?: string[];
  /** Where the phone was when it registered the business, by its IP. Null when not recorded. */
  registeredFrom: IpPlace | null;
  infoUpdatedAt: string | null;
  counts: Record<string, number>;
  pin: { ownerPinSet: boolean; ownerPinChangedAt: string | null; staffWithPin: number; lockouts: number };
  pinResets: PinReset[];
  backups: Array<{ id: string; bytes: number; schema: number; createdAt: string }>;
  dataCopy?: CopyDetail;
  /** The latest 50; `devices` counts them all. */
  deviceList: BusinessDevice[];
}

export interface WebBusinessPart {
  brandList: Array<{ id: string; name: string; category: string | null; type: string | null; typeId: string | null; createdAt: string }>;
  outletList: Array<{
    id: string;
    code: string;
    name: string;
    address: string;
    status: string;
    gstin: string | null;
    licences: Array<{ type: string; number: string }>;
  }>;
  legalEntities: Array<{ id: string; legalName: string; tradeName: string | null; pan: string | null }>;
}

export interface AccountPlanView {
  planName: string | null;
  /** Null with status ACTIVE: for life. */
  endsAt: string | null;
  status: 'ACTIVE' | 'EXPIRED' | 'NONE' | 'MANUAL';
}

/** Create business (pos-backend D81): an app business for a user we have or a new owner, with its key. */
export interface BusinessCreate {
  owner: { userId: string } | { name: string; email: string };
  name: string;
  /** A sub-type's code (BusinessTypeRow.code). */
  type?: string;
  phone?: string;
  note?: string;
}

export interface BusinessDetail extends BusinessSummary {
  /** App: its ACTIVE key; `token` only for admins who may see keys. Deactivated while the business is suspended or closed. */
  key: ShownKey | null;
  /** App: the keys it had before, newest first. */
  earlierKeys: KeySummary[];
  /** App: the business its key went to, with what was paid for it, which can be brought back. With a new `key` since, only the payments. */
  keyMovedTo: { id: string; name: string; at: string | null } | null;
  /** App: its own plan; null without an owner. */
  subscription: AccountPlanView | null;
  ownerAccount: { signsInWith: SignInProvider[]; signupPlace: IpPlace | null; lastLoginAt: string | null; createdAt: string; plan: AccountPlanView } | null;
  activity: AuditEntry[];
  app: AppBusinessPart | null;
  web: WebBusinessPart | null;
}

export interface BusinessQuery {
  q?: string;
  /** Left out: every business that is not closed. */
  status?: BusinessStatusFilter;
  categoryId?: string;
  kind?: BusinessKind;
  verified?: boolean;
  backup?: boolean;
  /** App businesses only. */
  copy?: CopyFilter;
  page?: number;
  limit?: number;
}

export type BusinessChange = 'SUSPEND' | 'REACTIVATE' | 'ACTIVATE' | 'CLOSE' | 'RESTORE';

export type ActivityRange = 'today' | '7d' | '30d';

export interface ActiveBusiness extends BusinessSummary {
  bills: number;
  netMinor: number;
  billsSeries: number[];
  checkIns: number;
  phones: number;
  checkInsSeries: number[];
}

export interface ActiveBusinesses extends Paged<ActiveBusiness> {
  range: ActivityRange;
  by: 'bills' | 'checkIns';
  dates: number[];
  summary: { billing: number; bills: number; netMinor: number; checkedIn: number; checkIns: number; phones: number };
}

export interface Member {
  id: string;
  userId: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  roles: Array<{ id: string; name: string; outlet: string | null }>;
  isOwner: boolean;
  isAdmin: boolean;
  status: 'ACTIVE' | 'SUSPENDED' | 'LEFT';
  accountStatus: 'ACTIVE' | 'BLOCKED' | 'DELETED' | 'NONE';
  lastLoginAt: string | null;
  joinedAt: string;
}

export interface Members extends Paged<Member> {
  roles: Array<{ id: string; name: string; isOwner: boolean }>;
}

export type MemberChange = { roleId: string } | { action: 'BLOCK' | 'UNBLOCK' | 'REMOVE' | 'RESTORE' };

export interface BusinessTypeRow {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  brands: number;
  createdAt: string;
}

export interface BusinessCategory extends BusinessTypeRow {
  /** `inApp`: the app has it too, so an app business can be one. */
  types: Array<BusinessTypeRow & { inApp: boolean }>;
}

export interface BusinessTypeSave {
  name?: string;
  sortOrder?: number;
  isActive?: boolean;
  /** Sub-types only: moves it to this business type. */
  categoryId?: string;
}

// ── users ──

export type AccountStatus = 'ACTIVE' | 'BLOCKED' | 'DELETED';
export type SignInProvider = 'PASSWORD' | 'PHONE_OTP' | 'GOOGLE' | 'APPLE' | 'EMAIL_OTP';

export interface UserSummary {
  id: string;
  name: string;
  email: string | null;
  /** Typed on their own phone: a contact, never a way to sign in. */
  phone: string | null;
  status: AccountStatus;
  statusReason: string | null;
  statusChangedAt: string | null;
  statusChangedBy: string | null;
  isAdmin: boolean;
  signsInWith: SignInProvider[];
  /** The web businesses they work in and the app businesses they own; never their own workspace. */
  businesses: Array<{ id: string; name: string; kind: BusinessKind; role: string | null }>;
  /** Devices verified as this person. */
  installs: number;
  lastLoginAt: string | null;
  /** Where the self sign-up came from: its IP and that IP's approximate place. Null when not recorded. */
  signupPlace: IpPlace | null;
  createdAt: string;
  origin: UserOrigin;
  billing: BillingMode;
  /** Someone has signed in to it. An account we added is not, until its owner's first Google sign-in. */
  claimed: boolean;
  keyShortName: string | null;
  /** Their ACTIVE keys: one for each app business, and one that may wait for their next. */
  keyCount: number;
}

export interface UserDetail extends UserSummary {
  /** The key that waits for their next business, and what was paid for that one already. */
  waitingKey: ShownKey | null;
  waitingPlan: AccountPlanView | null;
  /** The plan that lasts longest, whichever business it is for. */
  subscription: AccountPlanView;
  payments: Payment[];
  /** Every business of theirs, those they left included. */
  businessList: Array<{
    id: string;
    name: string;
    kind: BusinessKind;
    status: BusinessStatus;
    businessKey: string | null;
    /** App only, as the three below: made by our admin and not started, its key, its plan. */
    notStarted: boolean;
    key: { id: string; shortName: string } | null;
    plan: AccountPlanView | null;
    roles: string[];
    membership: 'ACTIVE' | 'SUSPENDED' | 'LEFT';
    since: string;
  }>;
  installList: Array<{
    id: string;
    businessId: string | null;
    storeName: string | null;
    deviceModel: string | null;
    platform: InstallPlatform | null;
    osVersion: string | null;
    appVersion: string | null;
    device: DeviceDetails | null;
    place: IpPlace | null;
    lastCheckInAt: string;
  }>;
  sessions: Array<{ id: string; device: string | null; ipAddress: string | null; createdAt: string; expiresAt: string }>;
  activity: AuditEntry[];
}

export interface UserQuery {
  q?: string;
  /** Left out: every account that is not deleted. */
  status?: AccountStatus;
  kind?: 'BUSINESS' | 'NONE' | 'ADMIN';
  provider?: 'PASSWORD' | 'GOOGLE';
  origin?: UserOrigin;
  /** 'false': accounts nobody has signed in to yet. */
  claimed?: 'true' | 'false';
  page?: number;
  limit?: number;
}

export type UserChange = 'BLOCK' | 'UNBLOCK' | 'DELETE' | 'RESTORE' | 'SIGN_OUT';

// ── keys, installs, stores ──

export type KeyStatus = 'ACTIVE' | 'REVOKED';
export type KeyOrigin = 'ADMIN' | 'COMMAND' | 'SIGN_UP';
export type Verification = 'NONE' | 'GOOGLE' | 'APPLE' | 'PHONE' | 'EMAIL';
export type InstallPlatform = 'ANDROID' | 'IOS' | 'WINDOWS';

/** What a device says about itself at a check-in; it leaves out what it does not know. */
export interface DeviceDetails {
  kind?: 'PHONE' | 'TABLET' | 'DESKTOP';
  cpu?: string;
  ramMb?: number;
  storageTotalMb?: number;
  storageFreeMb?: number;
  screenWidthPx?: number;
  screenHeightPx?: number;
  screenInches?: number;
  /** BCP 47, "en-IN". */
  language?: string;
  timezone?: string;
  batteryPercent?: number;
  charging?: boolean;
  network?: 'WIFI' | 'MOBILE' | 'ETHERNET' | 'OTHER' | 'NONE';
  carrier?: string;
  /** The store, as the device names it: "com.android.vending". */
  installedFrom?: string;
  securityPatch?: string;
  /** The printer its bills go to. */
  printer?: { connection?: string; name?: string; paperMm?: number };
}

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
  /** The account the key belongs to (O3); null for a key made before O3 that has none yet. */
  user: { id: string; name: string; email: string | null } | null;
  /** The business it is for (pos-backend D81); null while it waits for its user's next one. `held`: suspended or closed, so the key is deactivated. */
  business: { id: string; name: string; businessKey: string; held: boolean; started: boolean } | null;
}

export interface KeyDetail extends KeySummary {
  /** The canonical key text, "EIK1" + 138 symbols. */
  token: string;
}
/** A key on a business's or a user's page: its text only for admins who may see keys. */
export type ShownKey = Omit<KeyDetail, 'token'> & { token?: string };

/** Add user (O3): the person, and the store's contact number for the WhatsApp link. */
export interface UserAdd {
  name: string;
  email: string;
  phone?: string;
  note?: string;
}

export type UserOrigin = 'SELF' | 'EATINSTA';
export type BillingMode = 'IN_APP' | 'MANUAL';
export type StorePaymentMode = 'OFF' | 'OPTIONAL' | 'REQUIRED';
export type PaymentStatus = 'CREATED' | 'PAID' | 'FAILED' | 'REFUNDED';
export type PlanPeriod = 'MONTH' | 'YEAR' | 'LIFETIME';
/** MANUAL: given or recorded by our admin in the console (cash, bank transfer, a free month). */
export type PaymentProvider = 'RAZORPAY' | 'APPLE' | 'GOOGLE_PLAY' | 'MANUAL';
export type AndroidIndiaBilling = 'PLAY_AND_RAZORPAY' | 'RAZORPAY_ONLY' | 'PLAY_ONLY';

/** SUBSCRIPTION: a plan (paused since D77). ONE_TIME: the one-time payment, set in Settings. */
export type PlanKind = 'SUBSCRIPTION' | 'ONE_TIME';

export interface Plan {
  id: string;
  kind: PlanKind;
  name: string;
  tagline: string | null;
  features: string[];
  /** Paise. */
  monthlyPriceMinor: number | null;
  yearlyPriceMinor: number | null;
  /** One payment, for life; GST included. */
  lifetimePriceMinor: number | null;
  /** The struck-out MRP beside the price in the app. Display only. */
  mrpMinor: number | null;
  appleProductId: string | null;
  googleProductId: string | null;
  popular: boolean;
  sortOrder: number;
  /** AI assistant questions per day and per month; null uses the AI settings' defaults. */
  aiDailyQuestions: number | null;
  aiMonthlyQuestions: number | null;
  archivedAt: string | null;
}

export interface PlanInput {
  name: string;
  tagline?: string | null;
  features?: string[];
  monthlyPriceMinor?: number | null;
  yearlyPriceMinor?: number | null;
  lifetimePriceMinor?: number | null;
  mrpMinor?: number | null;
  appleProductId?: string | null;
  googleProductId?: string | null;
  popular?: boolean;
  sortOrder?: number;
  aiDailyQuestions?: number | null;
  aiMonthlyQuestions?: number | null;
}

export interface Payment {
  id: string;
  planName: string;
  period: PlanPeriod;
  amountMinor: number;
  currency: string;
  status: PaymentStatus;
  provider: PaymentProvider;
  /** Null for an App Store or Google Play purchase. */
  razorpayOrderId: string | null;
  /** Apple's original transaction id or Google Play's order id; null for Razorpay. */
  storeTransactionId: string | null;
  /** Bought with a store's test account, so no money came in: it is in no total. */
  sandbox?: boolean;
  razorpayPaymentId: string | null;
  paidAt: string | null;
  /** When the store or Razorpay refunded or revoked it; the plan was withdrawn then. */
  refundedAt?: string | null;
  /**
   * A Razorpay payment picked on Google Play's billing choice screen (India) must be reported to
   * Google Play within 24 hours, and so must its refund. Null for every other payment.
   */
  playReport?: PlayReport | null;
  createdAt: string;
}

export interface PlayReport {
  /** When Google Play took the sale; null until then. */
  reportedAt: string | null;
  /** Why the last try failed; retried hourly. Null when it went through. */
  error: string | null;
  /** How much of a refund Google Play has been told about, in paise. */
  refundReportedMinor: number | null;
}

/** The app business a payment or a plan is for (pos-backend D81). */
export interface BusinessRef {
  id: string;
  name: string;
  businessKey: string;
}

export interface PaymentRow extends Payment {
  user: { id: string; name: string; email: string | null };
  /** Null: for their next business. */
  business: BusinessRef | null;
}

export interface PaymentQuery {
  q?: string;
  status?: PaymentStatus;
  provider?: PaymentProvider;
  userId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface PaymentModeView {
  storePaymentMode: StorePaymentMode;
  /** The server can take money some way: Razorpay, the App Store or Google Play. */
  paymentsAvailable: boolean;
  channels?: { razorpay: boolean; appStore: boolean; googlePlay: boolean };
  /** What the app can buy now: the one-time payment, and any plan restored by hand. */
  activePlans: number;
  /** The one-time payment exists; Optional and Required need it (pos-backend D77). */
  oneTimePayment?: boolean;
}

/** The one-time payment (pos-backend D77): what a new store owner pays once, GST included. */
export interface OneTimePayment {
  id: string;
  name: string;
  /** The struck-out price, in paise. Display only. */
  mrpMinor: number;
  /** The selling price, in paise: what is charged before a code. */
  priceMinor: number;
  appleProductId: string | null;
  googleProductId: string | null;
  /** The App Store price, in paise, GST included, as the app shows it. Null shows the store's own price. */
  appleLifetimePriceMinor: number | null;
  /** The Google Play price, in paise, GST included, as the app shows it. Null shows the store's own price. */
  googleLifetimePriceMinor: number | null;
  /** AI assistant questions its holders may ask per day and per month; null uses the AI settings' defaults. */
  aiDailyQuestions: number | null;
  aiMonthlyQuestions: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface OneTimePaymentInput {
  mrpMinor: number;
  priceMinor: number;
  appleProductId?: string | null;
  googleProductId?: string | null;
  appleLifetimePriceMinor?: number | null;
  googleLifetimePriceMinor?: number | null;
  aiDailyQuestions?: number | null;
  aiMonthlyQuestions?: number | null;
}

/** Our own discount coupons (pos-backend D77), beside the influencer codes. */
export type DiscountCouponKind = 'PERCENT' | 'AMOUNT';
export type DiscountCouponStatus = 'LIVE' | 'SCHEDULED' | 'ENDED' | 'PAUSED' | 'ARCHIVED';

export interface DiscountCoupon {
  id: string;
  code: string;
  kind: DiscountCouponKind;
  percentOff: number | null;
  /** Paise off. */
  amountOffMinor: number | null;
  validFrom: string | null;
  validTo: string | null;
  maxUses: number | null;
  note: string | null;
  status: DiscountCouponStatus;
  /** Paid payments made with it; a refund gives its use back. */
  uses: number;
  /** What those payments took, in paise, after the discount. */
  revenueMinor: number;
  createdAt: string;
  updatedAt: string;
}

export interface DiscountCouponInput {
  code: string;
  kind: DiscountCouponKind;
  percentOff: number | null;
  amountOffMinor: number | null;
  validFrom: string | null;
  validTo: string | null;
  maxUses: number | null;
  note: string | null;
}

/** An edit: anything but the code; `paused` pauses or resumes it. */
export type DiscountCouponChange = Partial<Omit<DiscountCouponInput, 'code'>> & { paused?: boolean };

export interface DiscountCouponQuery {
  q?: string;
  status?: DiscountCouponStatus;
  page?: number;
  limit?: number;
}

/** An app file (APK) our website gives out (pos-backend D78). All of it is read from the file. */
export interface AppRelease {
  id: string;
  app: ReferralApp;
  appName: string;
  versionName: string;
  versionCode: number;
  /** The lowest Android API level it installs on. */
  minSdk: number;
  abis: string[];
  bytes: number;
  /** Signed with a development key, not the release key. */
  testKey: boolean;
  /** LIVE: on the website. KEPT: can be put there. REMOVED: its file was deleted to make room. */
  status: 'LIVE' | 'KEPT' | 'REMOVED';
  url: string | null;
  uploadedBy: string;
  uploadedAt: string;
  liveAt: string | null;
}

/** Why a file should not go on the website without a second look, in the server's words. */
export interface AppReleaseWarning {
  code: string;
  text: string;
}

/** On the website already when there are no warnings. */
export interface AppUploadResult {
  release: AppRelease;
  warnings: AppReleaseWarning[];
}

export interface AppReleaseQuery {
  app?: ReferralApp;
  page?: number;
  limit?: number;
}

/** An app page our admin may lock until the owner pays (pos-backend D74). */
export type LockablePage =
  | "REPORTS"
  | "EARNINGS"
  | "ANALYTICS"
  | "PURCHASE_ORDERS"
  | "INVENTORY"
  | "CUSTOMERS"
  | "LOYALTY"
  | "AI_ASSISTANT"
  | "KITCHEN_DISPLAY"
  | "LABEL_PRINTING";

/** GET /v1/platform/page-locks: every lockable page, and whether it is locked until paid. */
export interface PageLocksView {
  pages: { key: LockablePage; label: string; locked: boolean }[];
}

/** What the app shows around buying (PUT /v1/platform/app-purchase). */
export interface AppPurchaseSettings {
  /** A YouTube link or a public https video file; null shows no video page. */
  introVideoUrl: string | null;
  androidIndiaBilling: AndroidIndiaBilling;
}

export interface KeyRevoke {
  reason?: string;
}

export interface InstallSummary {
  id: string;
  appInstallId: string;
  /** `deactivated`: its business is suspended or closed. */
  key: { id: string; shortName: string; status: KeyStatus; deactivated: boolean };
  restaurantId: string | null;
  restaurantName: string | null;
  ownerPhone: string | null;
  verification: Verification;
  verifiedPhone: string | null;
  verifiedEmail: string | null;
  verifiedAt: string | null;
  appVersion: string | null;
  appBuild: number | null;
  /** Which of our apps it runs (X-Client-App of its last check-in, backend D85); null until a build that names it checks in. */
  clientApp: string | null;
  platform: InstallPlatform | null;
  osVersion: string | null;
  deviceModel: string | null;
  /** Both null for an older app, or an owner who has not agreed to the notice that names them. */
  device: DeviceDetails | null;
  place: IpPlace | null;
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
  /** Exact app name, as CLIENT_APPS lists it. */
  app?: string;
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

// ── influencer marketing (pos-backend src/modules/marketing) ──

export type InfluencerStage = 'RESEARCHING' | 'SHORTLISTED' | 'CONTACTED' | 'NEGOTIATING' | 'ONBOARDING' | 'PARTNER' | 'PAUSED' | 'DECLINED';
export type InfluencerNiche = 'FOOD_CREATOR' | 'RESTAURANT_REVIEWER' | 'FOOD_BUSINESS_EDUCATOR' | 'ENTREPRENEURSHIP' | 'FOOD_TRAVEL' | 'OTHER';
export type AudienceFit = 'HIGH' | 'MEDIUM' | 'LOW';
export type AffiliatePayoutMethod = 'UPI' | 'BANK';
export type CouponKind = 'FLASH' | 'CREATOR';
/** WAITING: no go-live time yet. */
export type CouponStatus = 'LIVE' | 'SCHEDULED' | 'WAITING' | 'ENDED' | 'PAUSED' | 'RETIRED';
/** ON_HOLD: inside the refund window. VOID: refunded, or not counted (see voidReason). */
export type SaleState = 'ON_HOLD' | 'PAYABLE' | 'PAID' | 'VOID';
export type AgreementTerm = 'DISCLOSURE' | 'NO_COUPON_SITES' | 'CONTENT_REVIEW';
export type ContentItem =
  | 'INTRO'
  | 'DEMO_BILLING'
  | 'DEMO_INVENTORY'
  | 'DEMO_KOT'
  | 'DEMO_OFFLINE'
  | 'OWNER_BENEFITS'
  | 'PLAN_OFFER'
  | 'COUPON_CODE'
  | 'LINK_IN_BIO'
  | 'AD_LABEL';

export interface InfluencerStats {
  clicks: number;
  sales: number;
  revenueMinor: number;
  /** Commission on hold + payable. */
  owedMinor: number;
}

export interface InfluencerRow {
  id: string;
  name: string;
  youtubeHandle: string | null;
  youtubeSubscribers: number | null;
  instagramHandle: string | null;
  instagramFollowers: number | null;
  engagementPercent: number | null;
  niche: InfluencerNiche;
  audienceFit: AudienceFit | null;
  stage: InfluencerStage;
  commissionPercent: number | null;
  city: string | null;
  /** When onboarding finished; a paused partner may go back to Partner. */
  onboardedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  stats: InfluencerStats;
}

export interface InfluencerList extends Paged<InfluencerRow> {
  stageCounts: Record<InfluencerStage, number>;
}

export interface InfluencerQuery {
  q?: string;
  stage?: InfluencerStage;
  niche?: InfluencerNiche;
  fit?: AudienceFit;
  platform?: 'YOUTUBE' | 'INSTAGRAM';
  archived?: boolean;
  /** Only those with commission on hold or payable. */
  owing?: boolean;
  sort?: 'newest' | 'name' | 'youtube' | 'instagram';
  page?: number;
  limit?: number;
}

export interface CouponRow {
  id: string;
  code: string;
  kind: CouponKind;
  discountPercent: number;
  validFrom: string | null;
  validTo: string | null;
  maxUses: number | null;
  status: CouponStatus;
  uses: number;
  revenueMinor: number;
  influencer: { id: string; name: string; stage: InfluencerStage; archived: boolean };
  createdAt: string;
}

export interface CouponQuery {
  q?: string;
  kind?: CouponKind;
  status?: CouponStatus;
  page?: number;
  limit?: number;
}

export type CommissionTotals = Record<SaleState, { count: number; commissionMinor: number }> & { revenueMinor: number };

export interface InfluencerDetail extends Omit<InfluencerRow, 'stats'> {
  email: string | null;
  phone: string | null;
  language: string | null;
  notes: string | null;
  agreementSignedOn: string | null;
  agreementRef: string | null;
  agreedTerms: AgreementTerm[];
  legalName: string | null;
  pan: string | null;
  gstin: string | null;
  payoutMethod: AffiliatePayoutMethod | null;
  upiId: string | null;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  bankIfsc: string | null;
  /** "UPI name@bank" or "A/c ••••1234 · IFSC". */
  payTo: string | null;
  linkSlug: string | null;
  /** The link made before there were two apps; it still opens IQ. */
  linkUrl: string | null;
  /** One link per app; empty until the link is made with the codes. */
  links: Array<{ app: ReferralApp; name: string; url: string }>;
  kitSentOn: string | null;
  goesLiveAt: string | null;
  contentDone: ContentItem[];
  coupons: CouponRow[];
  posts: Array<{ id: string; url: string; title: string | null; postedOn: string | null; createdAt: string }>;
  clicksByDay: Array<{ day: string; clicks: number }>;
  stats: InfluencerStats;
  commission: CommissionTotals;
}

/** Add influencer, and onboarding step 1. Blank text is sent as null. */
export interface InfluencerProfileInput {
  name: string;
  youtubeHandle: string | null;
  youtubeSubscribers: number | null;
  instagramHandle: string | null;
  instagramFollowers: number | null;
  engagementPercent: number | null;
  niche: InfluencerNiche;
  audienceFit: AudienceFit | null;
  stage?: InfluencerStage;
  email: string | null;
  phone: string | null;
  city: string | null;
  language: string | null;
  notes: string | null;
}

export interface InfluencerPartnerInput {
  commissionPercent: number | null;
  agreementSignedOn: string | null;
  agreementRef: string | null;
  agreedTerms: AgreementTerm[];
  legalName: string | null;
  pan: string | null;
  gstin: string | null;
  payoutMethod: AffiliatePayoutMethod | null;
  upiId: string | null;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  bankIfsc: string | null;
  kitSentOn: string | null;
  contentDone: ContentItem[];
}

export type InfluencerChange = Partial<InfluencerProfileInput & InfluencerPartnerInput>;

export interface CodesInput {
  flashCode: string;
  creatorCode: string;
  linkSlug: string;
}

export interface SaleRow {
  id: string;
  createdAt: string;
  influencer: { id: string; name: string };
  couponCode: string;
  buyer: { id: string; name: string; email: string | null };
  planName: string;
  period: PlanPeriod;
  /** The app it was bought in; null for sales before apps were told apart. */
  app: ReferralApp | null;
  listPriceMinor: number;
  /** The code's discount; null on older sales. */
  discountPercent: number | null;
  discountMinor: number;
  paidMinor: number;
  gstPercent: number;
  netMinor: number;
  commissionPercent: number;
  commissionMinor: number;
  state: SaleState;
  payableFrom: string;
  payoutId: string | null;
  voidReason: string | null;
}

export interface SaleList extends Paged<SaleRow> {
  totals: CommissionTotals;
}

export interface SaleQuery {
  q?: string;
  status?: SaleState;
  influencerId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface PayoutRow {
  id: string;
  influencer: { id: string; name: string };
  saleCount: number;
  commissionMinor: number;
  gstMinor: number;
  tdsMinor: number;
  paidMinor: number;
  method: AffiliatePayoutMethod | null;
  reference: string;
  invoiceNo: string | null;
  /** YYYY-MM-DD. */
  paidOn: string;
  note: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
}

export interface PayoutQuery {
  q?: string;
  influencerId?: string;
  status?: 'PAID' | 'CANCELLED';
  page?: number;
  limit?: number;
}

export interface PayoutPreview {
  influencer: { id: string; name: string; hasPan: boolean; gstin: string | null; payoutMethod: AffiliatePayoutMethod | null; payTo: string | null };
  saleCount: number;
  /** Payable sales' commission plus open wallet adjustments. */
  commissionMinor: number;
  /** The wallet adjustments inside commissionMinor. */
  adjustmentsMinor: number;
  /** Suggested; added when they are GST-registered. */
  gstMinor: number;
  /** Suggested (194H). */
  tdsMinor: number;
  tdsPercent: number;
  year: { commissionMinor: number; tdsMinor: number; thresholdMinor: number };
}

export interface PayoutInput {
  influencerId: string;
  /** The commission shown and paid: the server refuses the payout if it has changed since. */
  expectedCommissionMinor: number;
  gstMinor: number;
  tdsMinor: number;
  method: AffiliatePayoutMethod | null;
  reference: string;
  invoiceNo: string | null;
  /** YYYY-MM-DD. */
  paidOn: string;
  note: string | null;
}

export interface ProgramSettings {
  flashDiscountPercent: number;
  flashHours: number;
  creatorDiscountPercent: number;
  standardCommissionPercent: number;
  goodCommissionPercent: number;
  premiumCommissionPercent: number;
  gstPercent: number;
  holdDays: number;
  tdsPercent: number;
  tdsNoPanPercent: number;
  tdsThresholdMinor: number;
  landingUrl: string | null;
  kitUrl: string | null;
  updatedAt: string;
}

export type ProgramChange = Partial<Omit<ProgramSettings, 'updatedAt'>>;

export type MarketingPeriod = '7d' | '30d' | '90d' | 'all';

// ── Referrals and wallets (backend DECISIONS D69) ──

export type ReferralApp = 'IQ' | 'LABH';

/** Where one app's influencer link goes, and what lets the phone open the app from it. */
export interface AppLink {
  app: ReferralApp;
  name: string;
  playUrl: string | null;
  appStoreUrl: string | null;
  windowsStoreUrl: string | null;
  webUrl: string | null;
  androidPackage: string | null;
  androidSha256: string[];
  iosAppId: string | null;
  updatedAt: string;
}

export type AppLinkChange = Partial<Pick<AppLink, 'playUrl' | 'appStoreUrl' | 'windowsStoreUrl' | 'webUrl' | 'androidPackage' | 'androidSha256' | 'iosAppId'>>;

export type ReferralEventKind = 'INSTALL' | 'LINK_OPEN' | 'SIGN_IN' | 'COUPON_APPLIED' | 'CHECKOUT' | 'PAID' | 'REFUNDED';

export interface ReferralFunnel {
  app: ReferralApp | 'ALL';
  clicks: number;
  installs: number;
  linkOpens: number;
  signIns: number;
  couponsApplied: number;
  checkouts: number;
  paid: number;
  refunded: number;
  revenueMinor: number;
}

export interface ReferralEventRow {
  id: string;
  kind: ReferralEventKind;
  app: ReferralApp | null;
  user: { id: string; name: string; email: string | null } | null;
  couponCode: string | null;
  amountMinor: number | null;
  createdAt: string;
}

export interface InfluencerReferrals {
  /** "ALL" first, then one per app. */
  funnel: ReferralFunnel[];
  events: ReferralEventRow[];
}

export type WalletEntryKind = 'COMMISSION' | 'COMMISSION_VOID' | 'PAYOUT' | 'PAYOUT_CANCEL' | 'ADJUSTMENT';

export interface WalletSummary {
  balanceMinor: number;
  onHoldMinor: number;
  payableMinor: number;
  openAdjustmentsMinor: number;
  earnedMinor: number;
  paidOutMinor: number;
}

export interface WalletEntryRow {
  id: string;
  kind: WalletEntryKind;
  amountMinor: number;
  balanceMinor: number;
  note: string | null;
  createdBy: string;
  createdAt: string;
  sale: { id: string; couponCode: string } | null;
  payout: { id: string; reference: string } | null;
  settledPayoutId: string | null;
}

export interface InfluencerWallet extends Paged<WalletEntryRow> {
  summary: WalletSummary;
}

export interface MarketingOverview {
  period: MarketingPeriod;
  figures: {
    influencers: number;
    partners: number;
    clicks: number;
    sales: number;
    revenueMinor: number;
    discountMinor: number;
    commissionMinor: number;
    /** Sales per 100 clicks; null without clicks. */
    conversionPercent: number | null;
  };
  funnel: Array<{ stage: InfluencerStage; count: number }>;
  stageCounts: Record<InfluencerStage, number>;
  balances: { onHoldMinor: number; payableMinor: number; paidMinor: number };
  top: Array<{ id: string; name: string; sales: number; revenueMinor: number; commissionMinor: number; clicks: number }>;
  series: Array<{ day: string; clicks: number; sales: number; revenueMinor: number }>;
}

/** An IP and its approximate place (a DB-IP City Lite lookup on the server). */
export interface IpPlace {
  ip: string;
  /** ISO 3166-1 alpha-2, e.g. "IN". */
  country: string | null;
  region: string | null;
  city: string | null;
}

// ── the AI assistant (/v1/platform/ai) ──

export type AiProviderKind = 'ANTHROPIC' | 'OPENAI' | 'GEMINI';
export type AiEffort = 'low' | 'medium' | 'high';

export interface AiModelPrice {
  /** USD per million tokens. */
  input: number;
  output: number;
  cacheRead: number;
  /** Writing to the 5-minute prompt cache. */
  cacheWrite: number;
}

/** Where a model's price came from (pos-backend ai_model_prices, D63). */
export type AiPriceSource = 'SEED' | 'OFFICIAL' | 'ADMIN';

export interface AiModelPriceRow extends AiModelPrice {
  model: string;
  displayName: string;
  source: AiPriceSource;
  /** The last time the official page was read and agreed. */
  checkedAt: string | null;
  changedAt: string;
  /** The provider card's chosen model. */
  inUse: boolean;
}

export interface AiPriceTable {
  provider: AiProviderKind;
  sourceUrl: string;
  refreshEveryHours: number;
  lastRun: { at: string; outcome: 'OK' | 'FAILED'; found: number; changed: number; added: number; message: string | null } | null;
  lastOkAt: string | null;
  items: AiModelPriceRow[];
}

export interface AiProviderCard {
  kind: AiProviderKind;
  name: string;
  active: boolean;
  keySaved: boolean;
  /** The key's last four characters; the key itself is never sent. */
  keyEnding: string | null;
  keyUnreadable: boolean;
  model: string | null;
  suggestedModel: string;
  price: AiModelPrice | null;
  priceInputPerMTok: number | null;
  priceOutputPerMTok: number | null;
  lastTest: { at: string; ok: boolean; error: string | null; latencyMs: number | null } | null;
  updatedAt: string | null;
}

export interface AiSettings {
  enabled: boolean;
  /** The apps offer an AI model on the owner's own device (backend D100). */
  deviceAiShown: boolean;
  defaultDailyQuestions: number;
  defaultMonthlyQuestions: number;
  maxStepsPerQuestion: number;
  effort: AiEffort;
  maxOutputTokens: number;
  usdInrPaise: number;
  /** True while the rupee rate is read daily from the ECB; a rate typed here turns it off. */
  usdInrAuto: boolean;
  usdInrCheckedAt: string | null;
  /** The AI wallet's fees in basis points (1% = 100), and the least balance that starts a question. */
  walletPlatformFeeBps: number;
  walletGstBps: number;
  walletRazorpayFeeBps: number;
  walletAppleFeeBps: number;
  walletGoogleFeeBps: number;
  walletMinBalanceMinor: number;
  ready: boolean;
  providers: AiProviderCard[];
  updatedAt: string;
}

export type AiSettingsChange = Partial<
  Omit<AiSettings, 'usdInrCheckedAt' | 'ready' | 'providers' | 'updatedAt'>
>;

export interface AiProviderChange {
  active?: boolean;
  /** Null removes the saved key. */
  apiKey?: string | null;
  model?: string | null;
  priceInputPerMTok?: number | null;
  priceOutputPerMTok?: number | null;
}

export interface AiModelOption {
  id: string;
  displayName: string;
  createdAt: string | null;
  price: AiModelPrice | null;
}

export interface AiUsageReport {
  from: string;
  to: string;
  usdInrPaise: number;
  totals: {
    questions: number;
    accounts: number;
    calls: number;
    failedCalls: number;
    refusedCalls: number;
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens: number;
    cacheWriteTokens: number;
    /** Millionths of a US dollar. */
    costMicroUsd: number;
    unpricedCalls: number;
  };
  byDay: Array<{ date: string; questions: number; calls: number; costMicroUsd: number }>;
  byModel: Array<{ model: string; calls: number; inputTokens: number; outputTokens: number; costMicroUsd: number }>;
  topAccounts: Array<{ userId: string; name: string | null; email: string | null; questions: number; costMicroUsd: number; lastAskedAt: string }>;
  recentFailures: Array<{ at: string; model: string; outcome: 'ERROR' | 'REFUSED'; error: string | null; email: string | null }>;
  /** Question packs paid for in the range, and questions asked from packs. Absent on an older server. */
  packs?: { sold: number; revenueMinor: number; questionsSold: number; questionsUsed: number };
  /** Outfit matching (D89), counted in the figures above too: customers' photos, and the product learning job's
   * calls. Absent on an older server. */
  outfits?: { photos: number; photoCostMicroUsd: number; learningCalls: number; learningCostMicroUsd: number };
  /** AI wallets in the range, and what they all hold now. Absent on an older server. */
  wallet?: {
    topUps: number;
    revenueMinor: number;
    creditMinor: number;
    gstMinor: number;
    paymentFeeMinor: number;
    /** What Razorpay says it really kept. */
    providerFeeMinor: number;
    questions: number;
    chargedMinor: number;
    costMicroUsd: number;
    heldMinor: number;
  };
}

// ── the product learning job (/v1/platform/ai/learning, D89) ──

export type AiLearningStatus = 'WAITING' | 'LEARNED' | 'NOT_CLOTHES' | 'FAILED';
export type AiLearningOutcome = 'RUNNING' | 'OK' | 'PARTIAL' | 'FAILED' | 'STOPPED';

export interface AiLearningRun {
  id: string;
  trigger: 'SCHEDULE' | 'MANUAL';
  outcome: AiLearningOutcome;
  startedByName: string | null;
  startedAt: string;
  finishedAt: string | null;
  /** Products waiting when it began. */
  found: number;
  learned: number;
  notClothes: number;
  failed: number;
  /** A code; the console words it. */
  error: string | null;
  calls: number;
  /** Millionths of a US dollar. */
  costMicroUsd: number;
}

export interface AiLearningShop {
  businessId: string;
  name: string | null;
  products: number;
  learned: number;
  waiting: number;
  failed: number;
  lastLearnedAt: string | null;
}

export interface AiLearning {
  scheduleOn: boolean;
  everyHours: number;
  maxProductsPerRun: number;
  /** What a run needs: the assistant on, with a provider set up. */
  ai: 'READY' | 'OFF' | 'NOT_CONFIGURED';
  lastCheckAt: string | null;
  /** Null while nothing runs by itself. */
  nextCheckAt: string | null;
  running: boolean;
  usdInrPaise: number;
  products: Record<AiLearningStatus, number>;
  runs: AiLearningRun[];
  shops: AiLearningShop[];
}

export type AiLearningChange = Partial<Pick<AiLearning, 'scheduleOn' | 'everyHours' | 'maxProductsPerRun'>>;

export interface AiLearningProduct {
  id: string;
  businessId: string;
  businessName: string | null;
  name: string;
  category: string;
  options: string[];
  status: AiLearningStatus;
  /** What was read: words of a fixed list, such as TOP or DARK_GREEN. */
  slot: string | null;
  wearers: string[];
  colours: string[];
  occasions: string[];
  error: string | null;
  changedAt: string;
  learnedAt: string | null;
}

export interface AiLearningProductQuery {
  businessId?: string;
  status?: AiLearningStatus;
  q?: string;
  page: number;
  limit: number;
}

export type AiWalletEntryKind = 'TOP_UP' | 'USAGE' | 'REFUND' | 'REFUND_REVERSED' | 'ADJUSTMENT';

/** One account's AI wallet, in paise, with its latest entries. */
export interface AiWallet {
  balanceMinor: number;
  entries: Array<{
    id: string;
    kind: AiWalletEntryKind;
    amountMinor: number;
    at: string;
    costMicroUsd: number | null;
    platformFeeBps: number | null;
    note: string | null;
    createdBy: string | null;
  }>;
}

/** A prepaid pack of AI questions an owner buys once the plan's limit is used up. */
export interface AiPack {
  id: string;
  name: string;
  /** 0 for a wallet top-up. */
  questions: number;
  /** A wallet top-up's credit in paise; null or absent for a question pack. */
  creditMinor?: number | null;
  /** Paise, GST included. */
  priceMinor: number;
  currency: 'INR';
  active: boolean;
  sortOrder: number;
  updatedAt: string;
  /** The consumable product in App Store Connect / Play Console; null: not sold there. */
  appleProductId: string | null;
  googleProductId: string | null;
  /** Paid purchases, and what they brought in (paise). */
  sold: number;
  revenueMinor: number;
}

/** A question pack has questions and a price; a wallet top-up only its credit (the server prices it). */
export interface AiPackInput {
  name: string;
  questions?: number;
  creditMinor?: number;
  priceMinor?: number;
  active?: boolean;
  sortOrder?: number;
  appleProductId?: string | null;
  googleProductId?: string | null;
}

// ── Admin control of payments and plans (pos-backend billing-admin.service.ts, D62) ──

export interface PeriodView {
  id: string;
  paymentId: string;
  planName: string;
  provider: PaymentProvider;
  startsAt: string;
  /** Null for a lifetime period. */
  endsAt: string | null;
  lifetime: boolean;
  revokedAt: string | null;
  revokedReason: string | null;
  /** The end the payment bought, when an admin moved it. */
  originalEndsAt: string | null;
  state: 'RUNNING' | 'UPCOMING' | 'ENDED' | 'REVOKED';
}

export interface PaymentDetail extends PaymentRow {
  user: PaymentRow['user'] & { billing: BillingMode };
  storeProductId: string | null;
  couponCode: string | null;
  /** Whose code couponCode is: an influencer's, or one of our discount coupons; null without one. */
  codeSource?: 'INFLUENCER' | 'DISCOUNT' | null;
  listPriceMinor: number | null;
  discountMinor: number;
  refundReason: string | null;
  refundedMinor: number | null;
  recordedByName: string | null;
  adminNote: string | null;
  paidPeriod: PeriodView | null;
  /** Our GST tax invoice for it (D102); null when none is made, missing from an older server. */
  invoice?: {
    number: string;
    issuedAt: string;
    buyerName: string;
    buyerGstin: string | null;
    totalMinor: number;
    taxMinor: number;
    emailedTo: string | null;
    emailedAt: string | null;
    emailError: string | null;
  } | null;
  /** An invoice is owed but not made yet, and why. */
  invoicePending?: { error: string | null; /** Invoices are switched off on the server (D104). */ held?: boolean } | null;
  can: { recheck: boolean; refund: boolean; refundableMinor: number };
}

export interface RecheckResult {
  outcome: 'CREDITED' | 'ALREADY' | 'NOT_PAID' | 'MISMATCH';
  gatewayStatuses: string[];
  payment: PaymentDetail;
}

export interface RefundResult {
  refundedMinor: number;
  whole: boolean;
  refundStatus: string;
  payment: PaymentDetail;
}

export type PlanTier = 'FREE' | 'OFFLINE' | 'CLOUD';

export interface SubscriptionRow {
  user: { id: string; name: string; email: string | null; billing: BillingMode };
  lifetime: boolean;
  cloudUntil: string | null;
  tier: PlanTier;
  /** Their app businesses that are not closed, and how many of those a plan covers now. */
  businesses: number;
  coveredBusinesses: number;
  latestPlan: string | null;
  paidMinor: number;
  refundedMinor: number;
  payments: number;
  lastPaidAt: string | null;
}

export type SubscriptionStatusFilter = 'CLOUD' | 'EXPIRING' | 'LIFETIME' | 'LAPSED';

/** What the app is told it may open. */
export interface PlanAccess {
  tier: PlanTier;
  offlineForLife: boolean;
  cloudUntil: string | null;
  unpaidLocks?: LockablePage[];
}

/** An account's plans, or those of one of its businesses (`?business=`). */
/** What was paid for one business, whatever it is allowed now. */
export interface PaidFor {
  lifetime: boolean;
  cloudUntil: string | null;
}

export interface AccountSubscription {
  user: { id: string; name: string; email: string | null; billing: BillingMode; deleted: boolean };
  /** What that business is allowed now; for the whole account, the most any of them is. */
  access: PlanAccess;
  /** Every app business of theirs, the one used last first. `paid`: for it itself; it counts again once a suspended one is open. */
  businesses: (BusinessRef & { status: BusinessStatus; notStarted: boolean; access: PlanAccess; paid: PaidFor })[];
  /** The pages locked now: the unpaid locks while it is Free, else none (D74). */
  lockedPages?: LockablePage[];
  /** `business` null: for their next one. */
  periods: (PeriodView & { business: BusinessRef | null })[];
  payments: (PaymentRow & { adminNote: string | null; recordedByName: string | null })[];
}

export interface GivePlanInput {
  /** One of their businesses; null for their next one. */
  businessId: string | null;
  planId: string;
  period: PlanPeriod;
  amountMinor: number;
  note: string;
}

export interface PaymentTotals {
  from: string;
  to: string;
  paid: { count: number; grossMinor: number };
  refunded: { count: number; amountMinor: number };
  unfinished: number;
  byProvider: { provider: PaymentProvider; count: number; grossMinor: number }[];
  byPlan: { planName: string; period: PlanPeriod; count: number; grossMinor: number }[];
  now: { cloud: number; lifetime: number; expiringIn7Days: number };
}

// ── Activity events (pos-backend events.service.ts) ──

export type EventSource = 'SERVER' | 'APP' | 'ADMIN';
export type EventCategory = 'account' | 'subscription' | 'payment' | 'app' | 'admin';

export interface ActivityEvent {
  id: string;
  at: string;
  /** When the phone says it happened (app events). */
  occurredAt: string | null;
  name: string;
  label: string;
  category: EventCategory;
  source: EventSource;
  user: { id: string; name: string; email: string | null } | null;
  installId: string | null;
  storeName: string | null;
  paymentId: string | null;
  platform: string | null;
  appVersion: string | null;
  actorName: string | null;
  props: Record<string, string | number | boolean | null>;
}

export interface EventQuery {
  q?: string;
  name?: string;
  category?: EventCategory;
  source?: EventSource;
  userId?: string;
  installId?: string;
  /** An app business: the events of every phone that runs it. */
  businessId?: string;
  paymentId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface EventSummary {
  from: string;
  to: string;
  events: { name: string; label: string; category: EventCategory; count: number; people: number }[];
  funnel: { step: string; label: string; people: number }[];
}
