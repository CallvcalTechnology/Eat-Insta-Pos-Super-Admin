// Influencer marketing's words, in one place: every page and dialog shows these, so a stage, a
// niche or a checklist item reads the same everywhere. Badges and their colours are in
// components/status/badges.tsx.

import type {
  AgreementTerm,
  AudienceFit,
  ContentItem,
  CouponKind,
  InfluencerNiche,
  InfluencerStage,
  ReferralApp,
  ReferralEventKind,
  SaleState,
  WalletEntryKind,
} from '@/lib/api/types';

export const STAGES: ReadonlyArray<{ value: InfluencerStage; label: string }> = [
  { value: 'RESEARCHING', label: 'Researching' },
  { value: 'SHORTLISTED', label: 'Shortlisted' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'NEGOTIATING', label: 'Negotiating' },
  { value: 'ONBOARDING', label: 'Onboarding' },
  { value: 'PARTNER', label: 'Partner' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'DECLINED', label: 'Declined' },
];
export const stageLabel = (s: InfluencerStage) => STAGES.find((x) => x.value === s)?.label ?? s;

/** Stages an admin may pick by hand: Partner comes only from finishing onboarding. */
export const PICKABLE_STAGES = STAGES.filter((s) => s.value !== 'PARTNER');

export const NICHES: ReadonlyArray<{ value: InfluencerNiche; label: string }> = [
  { value: 'FOOD_CREATOR', label: 'Food creator' },
  { value: 'RESTAURANT_REVIEWER', label: 'Restaurant reviewer' },
  { value: 'FOOD_BUSINESS_EDUCATOR', label: 'Food-business educator' },
  { value: 'ENTREPRENEURSHIP', label: 'Entrepreneurship' },
  { value: 'FOOD_TRAVEL', label: 'Food & travel' },
  { value: 'OTHER', label: 'Other' },
];
export const nicheLabel = (n: InfluencerNiche) => NICHES.find((x) => x.value === n)?.label ?? n;

export const FITS: ReadonlyArray<{ value: AudienceFit; label: string }> = [
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
];

export const KIND_LABEL: Record<CouponKind, string> = { FLASH: 'Launch', CREATOR: 'Creator' };

export const SALE_STATES: ReadonlyArray<{ value: SaleState; label: string }> = [
  { value: 'ON_HOLD', label: 'On hold' },
  { value: 'PAYABLE', label: 'Payable' },
  { value: 'PAID', label: 'Paid' },
  { value: 'VOID', label: 'Cancelled' },
];

/** What a partner agrees to (all three are needed to finish onboarding). */
export const AGREEMENT_TERMS: ReadonlyArray<{ value: AgreementTerm; label: string; hint: string }> = [
  { value: 'DISCLOSURE', label: 'Labels paid content as an ad', hint: 'ASCI: an upfront #ad, #collab or "Paid partnership" on every post, not buried in hashtags.' },
  { value: 'NO_COUPON_SITES', label: 'Shares codes only with their audience', hint: 'Never on coupon, deal or cashback sites.' },
  { value: 'CONTENT_REVIEW', label: 'Shows us content before posting', hint: 'So claims about EatInsta POS IQ are right.' },
];

/** The brief's content expectations, as a checklist per partner. */
export const CONTENT_ITEMS: ReadonlyArray<{ value: ContentItem; label: string }> = [
  { value: 'INTRO', label: 'Introduces EatInsta POS IQ' },
  { value: 'DEMO_BILLING', label: 'Demo: billing' },
  { value: 'DEMO_INVENTORY', label: 'Demo: inventory' },
  { value: 'DEMO_KOT', label: 'Demo: KOT' },
  { value: 'DEMO_OFFLINE', label: 'Demo: works offline' },
  { value: 'OWNER_BENEFITS', label: 'Explains how it helps restaurant owners' },
  { value: 'PLAN_OFFER', label: 'Shows the plan offer' },
  { value: 'COUPON_CODE', label: 'Shares their code' },
  { value: 'LINK_IN_BIO', label: 'Purchase link in description or bio' },
  { value: 'AD_LABEL', label: 'Labelled as an ad (#ad / #collab)' },
];

/** Followers the way creators count them: 250K, 1.2M. */
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export const followers = (n: number | null) => (n === null ? '—' : compact.format(n));

/** "20%", "12.5%". */
export const percent = (n: number | null) => (n === null ? '—' : `${Number(n.toFixed(4))}%`);

/** A handle as shown: "@name". */
export const handle = (h: string | null) => (h ? `@${h}` : null);

/** A code's base from a name: "Ranveer Brar" → "RANVEER". */
export function codeBase(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? '';
  return first.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14);
}

/** A link's last part from a name: "Kamiya Jani" → "kamiya-jani". */
export function slugFrom(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

/** Rupees as typed ("1,250.50") to paise; null when blank, NaN when not an amount. */
export function toPaise(text: string): number | null {
  const t = text.replace(/[,\s₹]/g, '');
  if (t === '') return null;
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : Number.NaN;
}
export const fromPaise = (minor: number) => String(minor / 100);

/** A number as typed; null when blank, NaN when not a number. */
export function toNumber(text: string): number | null {
  const t = text.replace(/[,\s%]/g, '');
  if (t === '') return null;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : Number.NaN;
}

/** Today in India, YYYY-MM-DD: the default "paid on". */
export const todayInIndia = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

// ── Referrals and wallets (backend D69) ──

export const APP_LABEL: Record<ReferralApp, string> = { IQ: 'EatInsta POS IQ', LABH: 'Labh IQ POS' };
export const APP_SHORT: Record<ReferralApp, string> = { IQ: 'IQ', LABH: 'Labh' };

export const REFERRAL_EVENT_LABEL: Record<ReferralEventKind, string> = {
  INSTALL: 'Installed from the link',
  LINK_OPEN: 'Opened the app from the link',
  SIGN_IN: 'Signed in (account tied)',
  COUPON_APPLIED: 'Code applied',
  CHECKOUT: 'Started paying',
  PAID: 'Paid',
  REFUNDED: 'Refunded',
};

export const WALLET_KIND_LABEL: Record<WalletEntryKind, string> = {
  COMMISSION: 'Commission',
  COMMISSION_VOID: 'Commission cancelled',
  PAYOUT: 'Payout',
  PAYOUT_CANCEL: 'Payout cancelled',
  ADJUSTMENT: 'Adjustment',
};
