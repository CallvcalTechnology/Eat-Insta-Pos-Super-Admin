// One function per backend route. Screens call these, never `api.get`
// directly, so a route change is a one-line edit here.

import { api, request } from './client';
import { uploadFile, type UploadOptions } from './upload';
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/browser';
import type {
  Passkey,
  PasskeyAnswer,
  PasskeyList,
  PasskeyPrompt,
  Tokens,
  ConfirmCodeAnswer,
  TestEmail,
  TestEmailChange,
  TestEmailCreate,
  AccountSubscription,
  ActivityEvent,
  AppRelease,
  AppReleaseQuery,
  AppUploadResult,
  DiscountCoupon,
  DiscountCouponChange,
  DiscountCouponInput,
  DiscountCouponQuery,
  OneTimePayment,
  OneTimePaymentInput,
  EventCategory,
  EventQuery,
  EventSummary,
  GivePlanInput,
  PaymentDetail,
  PaymentTotals,
  PeriodView,
  RecheckResult,
  RefundResult,
  SubscriptionRow,
  SubscriptionStatusFilter,
  CodesInput,
  AppLink,
  AppLinkChange,
  CouponQuery,
  CouponRow,
  InfluencerReferrals,
  InfluencerWallet,
  InfluencerChange,
  InfluencerDetail,
  InfluencerList,
  InfluencerProfileInput,
  InfluencerQuery,
  MarketingOverview,
  MarketingPeriod,
  PayoutInput,
  PayoutPreview,
  PayoutQuery,
  PayoutRow,
  ProgramChange,
  ProgramSettings,
  SaleList,
  SaleQuery,
  ActiveBusinesses,
  ActivityRange,
  AdminInvite,
  AdminListQuery,
  AdminSettings,
  AdminSettingsChange,
  MailSettings,
  MailSettingsChange,
  ServerSettings,
  ServerSettingsChange,
  ServerSettingTestable,
  AiLearning,
  AiLearningChange,
  AiLearningProduct,
  AiLearningProductQuery,
  AiModelOption,
  AiProviderChange,
  AiProviderKind,
  AiSettings,
  AiSettingsChange,
  AiPack,
  AiPackInput,
  AiWallet,
  AiModelPrice,
  AiPriceTable,
  AiUsageReport,
  AdminUpdate,
  AdminUser,
  Analytics,
  ApiLogEntry,
  ApiLogQuery,
  AuditEntry,
  AuditQuery,
  BusinessCategory,
  BusinessChange,
  BusinessCreate,
  BusinessDetail,
  BusinessQuery,
  BusinessSummary,
  BusinessTypeSave,
  DataCopySettings,
  DataCopySettingsChange,
  GoogleSignInRequest,
  Granularity,
  GoogleSignInResult,
  InstallDetail,
  InstallListQuery,
  InstallSummary,
  KeyDetail,
  KeyRevoke,
  LiveQuery,
  LiveBusinesses,
  Me,
  Member,
  MemberChange,
  Members,
  Metric,
  OverviewBreakdown,
  OverviewSeries,
  OverviewStats,
  Paged,
  PlatformMe,
  RestaurantDetail,
  RoleBoard,
  RoleCard,
  RoleSave,
  ServerLogLevel,
  ServerLogLine,
  SystemHealth,
  UserChange,
  UserAdd,
  UserDetail,
  UserQuery,
  BillingMode,
  Plan,
  PlanInput,
  PaymentModeView,
  PageLocksView,
  LockablePage,
  AppPurchaseSettings,
  PaymentQuery,
  PaymentRow,
  StorePaymentMode,
  UserSummary,
} from './types';
import type { Period, Section, SectionAnswer } from '@/lib/analytics/types';

// ── auth: Google only (EATINSTA_O2_GOOGLE_ONLY_PLAN, O2-R1) ──
//
// Google is the one way in. There is no one-time code, no email and password
// and no sign-up call of any kind: a platform admin is granted on the server or
// added in Admin Management, never made here (test/auth-gate.test.tsx).

/** The pre-auth call is `anonymous: true`: there is no token to send, and a
 *  401 from it must not trigger the refresh-then-sign-out dance. */
const anon = <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body, anonymous: true });

export const authApi = {
  logout: () => api.post<{ loggedOut: boolean }>('/v1/auth/logout'),
  me: () => api.get<Me>('/v1/auth/me'),
  /**
   * Google, sign-in only (O2-R7). `signInOnly: true` always: a Google account
   * with no Eatinsta account gets 404 NO_ACCOUNT and nothing is created on the
   * server. Being an admin is a separate question, and the gate asks it.
   */
  google: (idToken: string) =>
    anon<GoogleSignInResult>('/v1/auth/google', { idToken, signInOnly: true } satisfies GoogleSignInRequest),
  /** A passkey (pos-backend D93): what to sign, then the signed answer. Only an existing admin's works. */
  passkeyOptions: () => anon<PasskeyPrompt<PublicKeyCredentialRequestOptionsJSON>>('/v1/auth/passkey/options', {}),
  passkey: (body: PasskeyAnswer) => anon<Tokens>('/v1/auth/passkey', body),
};

// ── the admin API (pos-backend /v1/platform, platform admins only) ──

/** Console roles and store role templates are the same kind of list, at two addresses. */
const roleRoutes = (base: string) => ({
  list: (deleted: boolean, signal?: AbortSignal) => api.get<RoleBoard>(base, { deleted }, signal),
  create: (body: RoleSave & { name: string }) => api.post<RoleCard>(base, body),
  update: (id: string, body: RoleSave) => api.patch<RoleCard>(`${base}/${encodeURIComponent(id)}`, body),
  remove: (id: string) => api.del<RoleCard>(`${base}/${encodeURIComponent(id)}`),
  restore: (id: string) => api.post<RoleCard>(`${base}/${encodeURIComponent(id)}/restore`),
});

const M = '/v1/platform/marketing';

export const platformApi = {
  /** Who is signed in, if they are a platform admin; 403 FORBIDDEN otherwise. */
  me: () => api.get<PlatformMe>('/v1/platform/me'),
  /** Email the signed-in admin a code for a protected change (pos-backend D76). */
  confirmCode: () => api.post<ConfirmCodeAnswer>('/v1/platform/confirm-code', {}),

  /** The signed-in admin's own passkeys (pos-backend D93). */
  passkeys: {
    list: () => api.get<PasskeyList>('/v1/platform/passkeys'),
    /** A protected change: asks for the emailed code, or a passkey already there. */
    addOptions: () => api.post<PasskeyPrompt<PublicKeyCredentialCreationOptionsJSON>>('/v1/platform/passkeys/options', {}),
    add: (body: { challengeId: string; name: string; response: RegistrationResponseJSON }) => api.post<Passkey>('/v1/platform/passkeys', body),
    remove: (id: string) => api.del<{ removed: true }>(`/v1/platform/passkeys/${encodeURIComponent(id)}`),
    confirmOptions: () => api.post<PasskeyPrompt<PublicKeyCredentialRequestOptionsJSON>>('/v1/platform/passkeys/confirm-options', {}),
  },

  keys: {
    get: (id: string) => api.get<KeyDetail>(`/v1/platform/activation-keys/${encodeURIComponent(id)}`),
    /** Idempotent: revoking a revoked key returns it unchanged. */
    revoke: (id: string, body: KeyRevoke = {}) =>
      api.post<KeyDetail>(`/v1/platform/activation-keys/${encodeURIComponent(id)}/revoke`, body),
  },

  installs: {
    /** Latest check-in first. `q` matches restaurant, owner phone, verified phone or email, key short name, or the start of appInstallId. */
    list: (q: InstallListQuery = {}, signal?: AbortSignal) =>
      api.get<Paged<InstallSummary>>(
        '/v1/platform/installs',
        { q: q.q, verification: q.verification, activationKeyId: q.activationKeyId, app: q.app, page: q.page, limit: q.limit },
        signal,
      ),
    get: (id: string) => api.get<InstallDetail>(`/v1/platform/installs/${encodeURIComponent(id)}`),
    /** "Erase personal data": the withdrawal's erasure plus erasedByAdminAt (the phone is told STOPPED). */
    erase: (id: string) => api.post<InstallDetail>(`/v1/platform/installs/${encodeURIComponent(id)}/erase`, {}),
  },

  /** An app business's uploaded sales (M2a D5), under the business's own ID. The routes keep the code name "restaurants". */
  restaurants: {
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

  // ── Admin Management ──

  admins: {
    list: (q: AdminListQuery = {}, signal?: AbortSignal) => api.get<Paged<AdminUser>>('/v1/platform/admins', { ...q }, signal),
    /** Invited until their first Google sign-in on that address. 409 when it has an account that is not a Google one. */
    invite: (body: AdminInvite) => api.post<AdminUser>('/v1/platform/admins/invite', body),
    update: (id: string, body: AdminUpdate) => api.patch<AdminUser>(`/v1/platform/admins/${encodeURIComponent(id)}`, body),
    remove: (id: string) => api.del<AdminUser>(`/v1/platform/admins/${encodeURIComponent(id)}`),
    restore: (id: string) => api.post<AdminUser>(`/v1/platform/admins/${encodeURIComponent(id)}/restore`),
  },
  roles: roleRoutes('/v1/platform/roles'),
  roleTemplates: roleRoutes('/v1/platform/role-templates'),

  auditLogs: (q: AuditQuery = {}, signal?: AbortSignal) => api.get<Paged<AuditEntry>>('/v1/platform/audit-logs', { ...q }, signal),
  apiLogs: (q: ApiLogQuery = {}, signal?: AbortSignal) => api.get<Paged<ApiLogEntry>>('/v1/platform/api-logs', { ...q }, signal),
  serverLogs: (q: { q?: string; level?: ServerLogLevel } = {}, signal?: AbortSignal) =>
    api.get<{ items: ServerLogLine[] }>('/v1/platform/server-logs', { ...q }, signal),

  settings: {
    get: () => api.get<AdminSettings>('/v1/platform/settings'),
    update: (body: AdminSettingsChange) => api.patch<AdminSettings>('/v1/platform/settings', body),
  },

  /** Which shops may save their data here once a day (pos-backend D82). 409 when the server has no key for it. */
  dataCopy: {
    get: () => api.get<DataCopySettings>('/v1/platform/settings/data-copy'),
    update: (body: DataCopySettingsChange) => api.put<DataCopySettings>('/v1/platform/settings/data-copy', body),
  },

  serverSettings: {
    get: () => api.get<ServerSettings>('/v1/platform/server-settings'),
    update: (changes: ServerSettingsChange) => api.patch<ServerSettings>('/v1/platform/server-settings', { changes }),
    test: (group: ServerSettingTestable) => api.post<ServerSettings>(`/v1/platform/server-settings/test/${group}`, {}),
    restart: () => api.post<{ restarting: boolean }>('/v1/platform/server-settings/restart', {}),
  },

  mailSettings: {
    get: () => api.get<MailSettings>('/v1/platform/mail-settings'),
    update: (body: MailSettingsChange) => api.patch<MailSettings>('/v1/platform/mail-settings', body),
    check: () => api.post<MailSettings>('/v1/platform/mail-settings/check', {}),
    test: (to: string) => api.post<MailSettings>('/v1/platform/mail-settings/test', { to }),
  },

  testEmails: {
    list: () => api.get<TestEmail[]>('/v1/platform/test-emails'),
    /** Needs the emailed confirm code (D76). */
    create: (body: TestEmailCreate) => api.post<TestEmail>('/v1/platform/test-emails', body),
    /** Needs the emailed confirm code (D76). */
    update: (id: string, body: TestEmailChange) => api.patch<TestEmail>(`/v1/platform/test-emails/${encodeURIComponent(id)}`, body),
    remove: (id: string) => api.del<{ removed: boolean }>(`/v1/platform/test-emails/${encodeURIComponent(id)}`),
  },

  ai: {
    get: () => api.get<AiSettings>('/v1/platform/ai/settings'),
    update: (body: AiSettingsChange) => api.patch<AiSettings>('/v1/platform/ai/settings', body),
    updateProvider: (kind: AiProviderKind, body: AiProviderChange) =>
      api.patch<AiSettings>(`/v1/platform/ai/providers/${kind.toLowerCase()}`, body),
    /** The provider's own model list; `apiKey` lists with a key not saved yet. */
    models: (kind: AiProviderKind, apiKey?: string) =>
      api.post<AiModelOption[]>(`/v1/platform/ai/providers/${kind.toLowerCase()}/models`, apiKey ? { apiKey } : {}),
    test: (kind: AiProviderKind, model?: string) =>
      api.post<AiSettings>(`/v1/platform/ai/providers/${kind.toLowerCase()}/test`, model ? { model } : {}),
    usage: (q: { from?: string; to?: string }, signal?: AbortSignal) => api.get<AiUsageReport>('/v1/platform/ai/usage', { ...q }, signal),
    learning: (signal?: AbortSignal) => api.get<AiLearning>('/v1/platform/ai/learning', undefined, signal),
    updateLearning: (body: AiLearningChange) => api.patch<AiLearning>('/v1/platform/ai/learning', body),
    /** Answers when the run has started; `learning` says how it goes. */
    runLearning: () => api.post<AiLearning>('/v1/platform/ai/learning/run', {}),
    learningProducts: (q: AiLearningProductQuery, signal?: AbortSignal) =>
      api.get<Paged<AiLearningProduct>>('/v1/platform/ai/learning/products', { ...q }, signal),
    /** Without `ids`, all of the shop's. */
    learnAgain: (body: { businessId: string; ids?: string[] }) => api.post<{ count: number }>('/v1/platform/ai/learning/again', body),
    packs: (signal?: AbortSignal) => api.get<{ items: AiPack[] }>('/v1/platform/ai/packs', undefined, signal),
    createPack: (body: AiPackInput) => api.post<AiPack>('/v1/platform/ai/packs', body),
    updatePack: (id: string, body: Partial<AiPackInput>) => api.patch<AiPack>(`/v1/platform/ai/packs/${encodeURIComponent(id)}`, body),
    wallet: (userId: string, signal?: AbortSignal) => api.get<AiWallet>(`/v1/platform/ai/wallets/${encodeURIComponent(userId)}`, undefined, signal),
    adjustWallet: (userId: string, body: { amountMinor: number; note: string }) =>
      api.post<AiWallet>(`/v1/platform/ai/wallets/${encodeURIComponent(userId)}/adjustments`, body),
    prices: (kind: AiProviderKind, signal?: AbortSignal) => api.get<AiPriceTable>(`/v1/platform/ai/providers/${kind.toLowerCase()}/prices`, undefined, signal),
    refreshPrices: (kind: AiProviderKind) => api.post<AiPriceTable>(`/v1/platform/ai/providers/${kind.toLowerCase()}/prices/refresh`, {}),
    setPrice: (kind: AiProviderKind, model: string, body: AiModelPrice) =>
      api.put<AiPriceTable>(`/v1/platform/ai/providers/${kind.toLowerCase()}/prices/${encodeURIComponent(model)}`, body),
    officialPrice: (kind: AiProviderKind, model: string) =>
      api.post<AiPriceTable>(`/v1/platform/ai/providers/${kind.toLowerCase()}/prices/${encodeURIComponent(model)}/official`, {}),
  },

  // ── the dashboard ──

  overview: {
    stats: (signal?: AbortSignal) => api.get<OverviewStats>('/v1/platform/overview', undefined, signal),
    series: (metric: Metric, granularity: Granularity, signal?: AbortSignal) =>
      api.get<OverviewSeries>('/v1/platform/overview/series', { metric, granularity }, signal),
    breakdown: (signal?: AbortSignal) => api.get<OverviewBreakdown>('/v1/platform/overview/breakdown', undefined, signal),
  },
  analytics: (granularity: Granularity, signal?: AbortSignal) => api.get<Analytics>('/v1/platform/analytics', { granularity }, signal),
  liveBusinesses: (q: LiveQuery = {}, signal?: AbortSignal) => api.get<LiveBusinesses>('/v1/platform/live-businesses', { ...q }, signal),
  health: (signal?: AbortSignal) => api.get<SystemHealth>('/v1/platform/health', undefined, signal),

  // ── businesses and users ──

  businesses: {
    list: (q: BusinessQuery = {}, signal?: AbortSignal) => api.get<Paged<BusinessSummary>>('/v1/platform/businesses', { ...q }, signal),
    active: (q: { range: ActivityRange; page?: number; limit?: number }, signal?: AbortSignal) =>
      api.get<ActiveBusinesses>('/v1/platform/businesses/active', { ...q }, signal),
    get: (id: string) => api.get<BusinessDetail>(`/v1/platform/businesses/${encodeURIComponent(id)}`),
    /** Needs the keys capability; a new owner needs users too. 409 with `field: 'email'` for somebody we have. */
    create: (body: BusinessCreate) => api.post<{ id: string }>('/v1/platform/businesses', body),
    /** App: a new key; the old one stops on every phone. A business without a key gets one. */
    replaceKey: (id: string, reason: string) => api.post<BusinessDetail>(`/v1/platform/businesses/${encodeURIComponent(id)}/key/replace`, { reason }),
    /** App: its key and what was paid for it, from the business they moved to. */
    bringKeyBack: (id: string) => api.post<BusinessDetail>(`/v1/platform/businesses/${encodeURIComponent(id)}/key/bring-back`, {}),
    /** App: an owner PIN reset the phone offers at its next sync, for 24 hours. */
    openPinReset: (id: string, reason?: string) =>
      api.post<BusinessDetail>(`/v1/platform/businesses/${encodeURIComponent(id)}/pin-reset`, { reason: reason || null }),
    cancelPinReset: (id: string, ticketId: string) =>
      api.post<BusinessDetail>(`/v1/platform/businesses/${encodeURIComponent(id)}/pin-reset/${encodeURIComponent(ticketId)}/cancel`, {}),
    /** App, on an emailed request: its details, daily copy and cloud backups go for good; the ID, Business Key and dates stay. */
    eraseDetails: (id: string) => api.post<BusinessDetail>(`/v1/platform/businesses/${encodeURIComponent(id)}/erase-details`, {}),
    /** App: opens the daily copy to this one shop, or closes it; what it saved stays. */
    setDataCopy: (id: string, on: boolean) => api.put<BusinessDetail>(`/v1/platform/businesses/${encodeURIComponent(id)}/data-copy`, { on }),
    /** App, on an owner's request: all of its daily copy goes for good, and it saves again only after a new yes on the phone. */
    eraseSavedData: (id: string) => api.post<BusinessDetail>(`/v1/platform/businesses/${encodeURIComponent(id)}/data/erase`, {}),
    /** SUSPEND and CLOSE need a reason. 409 when an admin signs in only through it. */
    setStatus: (id: string, change: BusinessChange, reason?: string) =>
      api.post<BusinessSummary>(`/v1/platform/businesses/${encodeURIComponent(id)}/status`, { change, ...(reason ? { reason } : {}) }),
    members: (id: string, q: { q?: string; removed?: boolean; page?: number; limit?: number } = {}, signal?: AbortSignal) =>
      api.get<Members>(`/v1/platform/businesses/${encodeURIComponent(id)}/members`, { ...q }, signal),
    changeBrandType: (id: string, brandId: string, businessTypeId: string) =>
      api.patch<BusinessDetail>(`/v1/platform/businesses/${encodeURIComponent(id)}/brands/${encodeURIComponent(brandId)}/type`, { businessTypeId }),
    changeMember: (id: string, staffId: string, change: MemberChange) =>
      api.patch<Member>(`/v1/platform/businesses/${encodeURIComponent(id)}/members/${encodeURIComponent(staffId)}`, change),
  },
  businessTypes: {
    list: (signal?: AbortSignal) => api.get<{ categories: BusinessCategory[] }>('/v1/platform/business-types', undefined, signal),
    updateCategory: (id: string, body: BusinessTypeSave) =>
      api.patch<{ categories: BusinessCategory[] }>(`/v1/platform/business-types/categories/${encodeURIComponent(id)}`, body),
    createCategory: (body: { name: string }) => api.post<{ categories: BusinessCategory[] }>('/v1/platform/business-types/categories', body),
    create: (body: { categoryId: string; name: string }) => api.post<{ categories: BusinessCategory[] }>('/v1/platform/business-types/types', body),
    update: (id: string, body: BusinessTypeSave) =>
      api.patch<{ categories: BusinessCategory[] }>(`/v1/platform/business-types/types/${encodeURIComponent(id)}`, body),
  },
  // ── the one-time payment and our discount coupons (pos-backend D77) ──
  oneTimePayment: {
    get: () => api.get<{ oneTimePayment: OneTimePayment | null }>('/v1/platform/one-time-payment'),
    create: (body: OneTimePaymentInput) => api.post<{ oneTimePayment: OneTimePayment }>('/v1/platform/one-time-payment', body),
    update: (body: Partial<OneTimePaymentInput>) => api.patch<{ oneTimePayment: OneTimePayment }>('/v1/platform/one-time-payment', body),
  },
  discountCoupons: {
    list: (q: DiscountCouponQuery = {}, signal?: AbortSignal) => api.get<Paged<DiscountCoupon>>('/v1/platform/discount-coupons', { ...q }, signal),
    create: (body: DiscountCouponInput) => api.post<DiscountCoupon>('/v1/platform/discount-coupons', body),
    update: (id: string, body: DiscountCouponChange) => api.patch<DiscountCoupon>(`/v1/platform/discount-coupons/${encodeURIComponent(id)}`, body),
    archive: (id: string) => api.post<DiscountCoupon>(`/v1/platform/discount-coupons/${encodeURIComponent(id)}/archive`, {}),
    restore: (id: string) => api.post<DiscountCoupon>(`/v1/platform/discount-coupons/${encodeURIComponent(id)}/restore`, {}),
  },
  // ── the website's app files (pos-backend D78) ──
  appReleases: {
    list: (q: AppReleaseQuery = {}, signal?: AbortSignal) => api.get<Paged<AppRelease>>('/v1/platform/app-releases', { ...q }, signal),
    upload: (file: File, options: Omit<UploadOptions, 'type'>) =>
      uploadFile<AppUploadResult>('/v1/platform/app-releases', file, { type: 'application/vnd.android.package-archive', ...options }),
    publish: (id: string, acceptWarnings: boolean) => api.post<AppRelease>(`/v1/platform/app-releases/${encodeURIComponent(id)}/publish`, { acceptWarnings }),
    withdraw: (id: string) => api.post<AppRelease>(`/v1/platform/app-releases/${encodeURIComponent(id)}/withdraw`, {}),
  },
  // ── subscriptions (O3) ──
  plans: {
    list: (archived = false) => api.get<Plan[]>('/v1/platform/plans', { archived: String(archived) }),
    create: (body: PlanInput) => api.post<Plan>('/v1/platform/plans', body),
    update: (id: string, body: Partial<PlanInput>) => api.patch<Plan>(`/v1/platform/plans/${encodeURIComponent(id)}`, body),
    archive: (id: string) => api.post<Plan>(`/v1/platform/plans/${encodeURIComponent(id)}/archive`, {}),
    restore: (id: string) => api.post<Plan>(`/v1/platform/plans/${encodeURIComponent(id)}/restore`, {}),
  },
  payments: {
    list: (q: PaymentQuery = {}, signal?: AbortSignal) => api.get<Paged<PaymentRow>>('/v1/platform/payments', { ...q }, signal),
    totals: (q: { from?: string; to?: string } = {}) => api.get<PaymentTotals>('/v1/platform/payments/totals', { ...q }),
    get: (id: string) => api.get<PaymentDetail>(`/v1/platform/payments/${encodeURIComponent(id)}`),
    invoice: (id: string) => api.get<{ fileName: string; pdfBase64: string }>(`/v1/platform/payments/${encodeURIComponent(id)}/invoice`),
    recheck: (id: string) => api.post<RecheckResult>(`/v1/platform/payments/${encodeURIComponent(id)}/recheck`, {}),
    refund: (id: string, body: { amountMinor?: number; reason: string }) =>
      api.post<RefundResult>(`/v1/platform/payments/${encodeURIComponent(id)}/refund`, body),
  },
  subscriptions: {
    list: (q: { q?: string; status?: SubscriptionStatusFilter; page?: number; limit?: number } = {}, signal?: AbortSignal) =>
      api.get<Paged<SubscriptionRow>>('/v1/platform/subscriptions', { ...q }, signal),
    /** All of an account's plans, or one of its businesses'. */
    get: (userId: string, business?: string) => api.get<AccountSubscription>(`/v1/platform/subscriptions/${encodeURIComponent(userId)}`, { business }),
    give: (userId: string, body: GivePlanInput) =>
      api.post<AccountSubscription>(`/v1/platform/subscriptions/${encodeURIComponent(userId)}/give`, body),
  },
  periods: {
    revoke: (id: string, reason: string) => api.post<PeriodView>(`/v1/platform/subscription-periods/${encodeURIComponent(id)}/revoke`, { reason }),
    restore: (id: string) => api.post<PeriodView>(`/v1/platform/subscription-periods/${encodeURIComponent(id)}/restore`, {}),
    end: (id: string, body: { endsAt: string; reason: string }) =>
      api.post<PeriodView>(`/v1/platform/subscription-periods/${encodeURIComponent(id)}/end`, body),
  },
  events: {
    list: (q: EventQuery = {}, signal?: AbortSignal) => api.get<Paged<ActivityEvent>>('/v1/platform/events', { ...q }, signal),
    summary: (q: { from?: string; to?: string } = {}) => api.get<EventSummary>('/v1/platform/events/summary', { ...q }),
    names: () => api.get<{ name: string; label: string; category: EventCategory }[]>('/v1/platform/events/names'),
  },
  paymentMode: {
    get: () => api.get<PaymentModeView>('/v1/platform/payment-mode'),
    set: (storePaymentMode: StorePaymentMode) => api.put<PaymentModeView>('/v1/platform/payment-mode', { storePaymentMode }),
  },
  pageLocks: {
    get: () => api.get<PageLocksView>('/v1/platform/page-locks'),
    set: (locked: LockablePage[]) => api.put<PageLocksView>('/v1/platform/page-locks', { locked }),
  },
  appPurchase: {
    get: () => api.get<AppPurchaseSettings>('/v1/platform/app-purchase'),
    set: (body: Partial<AppPurchaseSettings>) => api.put<AppPurchaseSettings>('/v1/platform/app-purchase', body),
  },
  users: {
    list: (q: UserQuery = {}, signal?: AbortSignal) => api.get<Paged<UserSummary>>('/v1/platform/users', { ...q }, signal),
    get: (id: string) => api.get<UserDetail>(`/v1/platform/users/${encodeURIComponent(id)}`),
    rename: (id: string, name: string) => api.patch<UserDetail>(`/v1/platform/users/${encodeURIComponent(id)}`, { name }),
    add: (body: UserAdd) => api.post<{ user: UserDetail; key: KeyDetail }>('/v1/platform/users', body),
    setEmail: (id: string, email: string) => api.patch<UserDetail>(`/v1/platform/users/${encodeURIComponent(id)}`, { email }),
    setBilling: (id: string, billing: BillingMode) => api.patch<UserDetail>(`/v1/platform/users/${encodeURIComponent(id)}`, { billing }),
    replaceKey: (id: string, reason: string) => api.post<UserDetail>(`/v1/platform/users/${encodeURIComponent(id)}/key/replace`, { reason }),
    /** BLOCK and DELETE need a reason. 409 for an Eatinsta admin, or a business's only owner. */
    setStatus: (id: string, change: UserChange, reason?: string) =>
      api.post<UserDetail>(`/v1/platform/users/${encodeURIComponent(id)}/status`, { change, ...(reason ? { reason } : {}) }),
  },
  // ── influencer marketing ──
  marketing: {
    overview: (period: MarketingPeriod, signal?: AbortSignal) => api.get<MarketingOverview>(`${M}/overview`, { period }, signal),
    program: {
      get: () => api.get<ProgramSettings>(`${M}/program`),
      save: (change: ProgramChange) => api.put<ProgramSettings>(`${M}/program`, change),
    },
    influencers: {
      list: (q: InfluencerQuery = {}, signal?: AbortSignal) =>
        api.get<InfluencerList>(`${M}/influencers`, { ...q }, signal),
      get: (id: string) => api.get<InfluencerDetail>(`${M}/influencers/${encodeURIComponent(id)}`),
      create: (body: InfluencerProfileInput) => api.post<InfluencerDetail>(`${M}/influencers`, body),
      update: (id: string, change: InfluencerChange) => api.patch<InfluencerDetail>(`${M}/influencers/${encodeURIComponent(id)}`, change),
      archive: (id: string) => api.post<InfluencerDetail>(`${M}/influencers/${encodeURIComponent(id)}/archive`, {}),
      restore: (id: string) => api.post<InfluencerDetail>(`${M}/influencers/${encodeURIComponent(id)}/restore`, {}),
      /** 409 with details.missing when onboarding is not complete. */
      finishOnboarding: (id: string) => api.post<InfluencerDetail>(`${M}/influencers/${encodeURIComponent(id)}/onboarding/finish`, {}),
      referrals: (id: string, period: MarketingPeriod) => api.get<InfluencerReferrals>(`${M}/influencers/${encodeURIComponent(id)}/referrals`, { period }),
      wallet: (id: string, page: number) => api.get<InfluencerWallet>(`${M}/influencers/${encodeURIComponent(id)}/wallet`, { page }),
      adjust: (id: string, body: { amountMinor: number; note: string }) =>
        api.post<InfluencerWallet>(`${M}/influencers/${encodeURIComponent(id)}/wallet/adjustments`, body),
      createCodes: (id: string, body: CodesInput) => api.post<InfluencerDetail>(`${M}/influencers/${encodeURIComponent(id)}/codes`, body),
      goLive: (id: string, at: string | null) => api.put<InfluencerDetail>(`${M}/influencers/${encodeURIComponent(id)}/go-live`, { at }),
      addPost: (id: string, body: { url: string; title: string | null; postedOn: string | null }) =>
        api.post<InfluencerDetail>(`${M}/influencers/${encodeURIComponent(id)}/posts`, body),
      removePost: (id: string, postId: string) =>
        api.post<InfluencerDetail>(`${M}/influencers/${encodeURIComponent(id)}/posts/${encodeURIComponent(postId)}/remove`, {}),
    },
    apps: {
      list: () => api.get<AppLink[]>(`${M}/apps`),
      save: (app: AppLink['app'], change: AppLinkChange) => api.put<AppLink>(`${M}/apps/${encodeURIComponent(app.toLowerCase())}`, change),
    },
    coupons: {
      list: (q: CouponQuery = {}, signal?: AbortSignal) => api.get<Paged<CouponRow>>(`${M}/coupons`, { ...q }, signal),
      update: (id: string, change: { paused?: boolean; maxUses?: number | null }) => api.patch<null>(`${M}/coupons/${encodeURIComponent(id)}`, change),
      replace: (id: string, code: string) => api.post<null>(`${M}/coupons/${encodeURIComponent(id)}/replace`, { code }),
    },
    sales: {
      list: (q: SaleQuery = {}, signal?: AbortSignal) => api.get<SaleList>(`${M}/sales`, { ...q }, signal),
      refund: (id: string, reason: string) => api.post<null>(`${M}/sales/${encodeURIComponent(id)}/refund`, { reason }),
    },
    payouts: {
      list: (q: PayoutQuery = {}, signal?: AbortSignal) => api.get<Paged<PayoutRow>>(`${M}/payouts`, { ...q }, signal),
      preview: (influencerId: string) => api.get<PayoutPreview>(`${M}/payouts/preview`, { influencerId }),
      create: (body: PayoutInput) => api.post<{ id: string }>(`${M}/payouts`, body),
      cancel: (id: string, reason: string) => api.post<null>(`${M}/payouts/${encodeURIComponent(id)}/cancel`, { reason }),
    },
  },
};
