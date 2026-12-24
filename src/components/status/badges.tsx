// Every state the admin shows, with its one word and its one colour
// (EATINSTA_O1 plan, W2). Pages never pick a tone or write a state's word
// themselves: they render these, so a state reads the same on every screen.
//
// | State                    | Badge                                   |
// |--------------------------|-----------------------------------------|
// | Active key               | Active (success)                        |
// | Revoked key              | Revoked (danger)                        |
// | Its business is suspended or closed | Deactivated (warning)        |
// | Verified                 | Verified · Google / Verified · phone (success) |
// | Not verified             | Not verified (neutral)                  |
// | Clock skew over 600 s    | Clock off <n> d/h/min (warning)         |
// | Consent withdrawn        | Withdrawn (warning)                     |
// | Erased by our admin      | Erased by us (warning)                  |
// | activeRestaurants > 1    | <n> active stores (warning)             |
//
// Stores (EATINSTA_M2A_INSIGHTS_PLAN, W1):
//
// | State                          | Badge                                 |
// |--------------------------------|---------------------------------------|
// | Uploading                      | On (success)                          |
// | uploadStoppedAt set            | Stopped (warning)                     |
// | ERASED                         | Erased by owner / Erased by us (warning) |
// | The uploader is REPLACED       | Replaced (neutral)                    |
// | No figure check yet            | Not checked (neutral)                 |
// | Every check matches            | Figures match (success)               |
// | Some checks differ             | <n> days differ (danger)              |
// | rowsScrubbed > 0               | Sent <n> fields it should not (danger) |
// | A phone's token: active        | Active (success)                      |
// | … replaced by another phone    | Replaced (neutral)                    |
// | … revoked                      | Revoked (danger)                      |
// | One date's check: equal        | Matches (success)                     |
// | One date's check: not equal    | Differs (danger)                      |
//
// Offline stores (owner, 2026-12-07):
//
// | State                          | Badge                                 |
// |--------------------------------|---------------------------------------|
// | Sends its sales to Eatinsta    | On (success)                          |
// | Its sales were erased          | Erased (warning)                      |
// | Never sent its sales           | Off (neutral)                         |
//
// The daily copy of a business's data (pos-backend D82):
//
// | State                          | Badge                                 |
// |--------------------------------|---------------------------------------|
// | Not open to it, for any reason | Closed for this shop (neutral)        |
// | Its owner said no              | Owner said no (neutral)               |
// | Neither a yes nor a no came    | No answer yet (neutral)               |
// | A yes, and nothing here yet    | Not saved yet (neutral)               |
// | The first copy is on its way   | First copy not finished (info)        |
// | All that its phone had is here | Saved (success)                       |
// | The same, less some records    | Saved, records missing (warning)      |
// | In use, not saved for 3 days   | Late (warning)                        |
// | We hold fewer than the phone   | Records missing (warning)             |
//
// Whether a business is open, in the words its owner chose from in the app:
//
// | State                          | Badge                                 |
// |--------------------------------|---------------------------------------|
// | mainHours                      | Open with main hours (success)        |
// | noMainHours                    | Open with no main hours (success)     |
// | temporarilyClosed              | Temporarily closed (warning)          |
// | permanentlyClosed              | Permanently closed (neutral)          |
//
// The uploader's clock uses ClockBadge, as an install's does.

import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { type CopyState, copyState } from '@/lib/daily-copy';
import { clockOffText, displayText } from '@/lib/format';
import { stageLabel } from '@/lib/marketing';
import type {
  AppRelease,
  CopyDetail,
  CopyStatus,
  CouponStatus,
  DiscountCouponStatus,
  InfluencerStage,
  KeyStatus,
  RestaurantSummary,
  SaleState,
  SyncDeviceStatus,
  UploadStatus,
  Verification,
} from '@/lib/api/types';

/** `deactivated`: the key's business is suspended or closed; reactivating that activates the key again. */
export function KeyStatusBadge({ status, deactivated = false }: { status: KeyStatus; deactivated?: boolean }) {
  if (status === 'REVOKED') return <Badge tone="danger">Revoked</Badge>;
  return deactivated ? <Badge tone="warning">Deactivated</Badge> : <Badge tone="success">Active</Badge>;
}

export function VerificationBadge({ verification }: { verification: Verification }) {
  if (verification === 'GOOGLE') return <Badge tone="success">Verified · Google</Badge>;
  // 'PHONE' is what an install verified BEFORE O2 made Google the only way in
  // (EATINSTA_O2_GOOGLE_ONLY_PLAN): the server can still answer it for such a
  // row, so it is still drawn — named by the method, not by the SMS that is gone.
  if (verification === 'PHONE') return <Badge tone="success">Verified · phone</Badge>;
  if (verification === 'APPLE') return <Badge tone="success">Verified · Apple</Badge>;
  // An email code (2026-12-17).
  if (verification === 'EMAIL') return <Badge tone="success">Verified · email</Badge>;
  return <Badge tone="neutral">Not verified</Badge>;
}

/** Nothing when the phone's clock is within ten minutes of ours, or unknown. */
export function ClockBadge({ skewSeconds }: { skewSeconds: number | null | undefined }) {
  const text = clockOffText(skewSeconds);
  if (!text) return null;
  const ahead = (skewSeconds ?? 0) > 0;
  return (
    <Badge tone="warning" title={`The phone's clock was ${ahead ? 'ahead of' : 'behind'} ours at its last check-in`}>
      {text}
    </Badge>
  );
}

/** The owner withdrew consent on the phone. */
export function WithdrawnBadge({ at }: { at: string | null | undefined }) {
  if (!at) return null;
  return <Badge tone="warning">Withdrawn</Badge>;
}

/** We erased the install's personal data ("Erase personal data"). */
export function ErasedBadge({ at }: { at: string | null | undefined }) {
  if (!at) return null;
  return <Badge tone="warning">Erased by us</Badge>;
}

/** One key should sign up one restaurant; more than one seen in 14 days is worth a look. */
export function RestaurantsBadge({ count }: { count: number }) {
  if (count <= 1) return null;
  return <Badge tone="warning">{count} active stores</Badge>;
}

/**
 * A store's upload, in one word. Erased comes first, then a stop, then a
 * replaced uploader; anything else is uploading. Who erased it is said when the
 * answer carries it (a store's page always does).
 */
export function UploadStatusBadge({
  store,
}: {
  store: Pick<RestaurantSummary, 'status' | 'uploadStatus' | 'uploader' | 'erasedBy'>;
}) {
  if (store.status === 'ERASED' || store.uploadStatus === 'ERASED') {
    const by = store.erasedBy === 'ADMIN' ? ' by us' : store.erasedBy === 'OWNER' ? ' by owner' : '';
    return <Badge tone="warning">Erased{by}</Badge>;
  }
  if (store.uploadStatus === 'STOPPED') return <Badge tone="warning">Stopped</Badge>;
  if (store.uploader?.status === 'REPLACED') return <Badge tone="neutral">Replaced</Badge>;
  return <Badge tone="success">On</Badge>;
}

/** Whether an app business's sales reach Eatinsta; its Sales tab says more. */
export function SalesUploadBadge({ upload }: { upload: UploadStatus | 'NONE' }) {
  if (upload === 'ON') return <Badge tone="success">On</Badge>;
  if (upload === 'NONE') return <Badge tone="neutral">Off</Badge>;
  return <Badge tone="warning">{upload === 'ERASED' ? 'Erased' : 'Stopped'}</Badge>;
}

const COPY_BADGE: Record<CopyState, { label: string; tone: 'neutral' | 'info' | 'success' | 'warning' }> = {
  CLOSED: { label: 'Closed for this shop', tone: 'neutral' },
  NO: { label: 'Owner said no', tone: 'neutral' },
  NO_ANSWER: { label: 'No answer yet', tone: 'neutral' },
  NOT_SAVED: { label: 'Not saved yet', tone: 'neutral' },
  FIRST_COPY: { label: 'First copy not finished', tone: 'info' },
  SAVED_SHORT: { label: 'Saved, records missing', tone: 'warning' },
  SAVED: { label: 'Saved', tone: 'success' },
};

export function CopyStateBadge({ copy }: { copy: CopyDetail }) {
  const b = COPY_BADGE[copyState(copy)];
  return <Badge tone={b.tone}>{b.label}</Badge>;
}

/** Nothing while the daily copy is fine. The business's page says what to do. */
export function CopyWarningBadge({ warning, className }: { warning: CopyStatus['warning']; className?: string }) {
  if (!warning) return null;
  const late = warning === 'LATE';
  return (
    <Badge tone="warning" className={className} title={late ? 'Its phones are in use, but nothing was saved for 3 days' : 'Some of its records are missing on our side'}>
      {late ? 'Late' : 'Records missing'}
    </Badge>
  );
}

/** A state we do not know yet is shown as it came. */
export function OpenStateBadge({ status }: { status: string }) {
  if (status === 'mainHours') return <Badge tone="success">Open with main hours</Badge>;
  if (status === 'noMainHours') return <Badge tone="success">Open with no main hours</Badge>;
  if (status === 'temporarilyClosed') return <Badge tone="warning">Temporarily closed</Badge>;
  if (status === 'permanentlyClosed') return <Badge tone="neutral">Permanently closed</Badge>;
  return <Badge tone="neutral">{displayText(status)}</Badge>;
}

/** The figure checks of a store (§6.10): none yet, all equal, or how many dates differ. */
export function FiguresBadge({ figures }: { figures: { checked: number; mismatched: number } }) {
  if (figures.checked === 0) return <Badge tone="neutral">Not checked</Badge>;
  if (figures.mismatched === 0) return <Badge tone="success">Figures match</Badge>;
  const n = figures.mismatched;
  return <Badge tone="danger">{n === 1 ? '1 day differs' : `${n} days differ`}</Badge>;
}

/** The phone sent values the upload's scope blanks (the server blanked and counted them). */
export function ScrubbedBadge({ count }: { count: number | null | undefined }) {
  if (!count || count <= 0) return null;
  return (
    <Badge tone="danger" title="The server blanked them before storing; their values were never kept or logged">
      {count === 1 ? 'Sent 1 field it should not' : `Sent ${count} fields it should not`}
    </Badge>
  );
}

/** A phone's sales token. */
export function DeviceStatusBadge({ status }: { status: SyncDeviceStatus }) {
  if (status === 'REVOKED') return <Badge tone="danger">Revoked</Badge>;
  if (status === 'REPLACED') return <Badge tone="neutral">Replaced</Badge>;
  return <Badge tone="success">Active</Badge>;
}

/** One business date's figure check. */
export function FigureMatchBadge({ match }: { match: boolean }) {
  return match ? <Badge tone="success">Matches</Badge> : <Badge tone="danger">Differs</Badge>;
}

// Influencer marketing (EATINSTA_INFLUENCER_MARKETING_DESIGN.md):
//
// | State                          | Badge                                 |
// |--------------------------------|---------------------------------------|
// | Researching · Shortlisted      | <stage> (neutral)                     |
// | Contacted · Negotiating        | <stage> (info)                        |
// | Onboarding                     | Onboarding (warning)                  |
// | Partner                        | Partner (success)                     |
// | Paused · Declined              | <stage> (neutral)                     |
// | A code live / scheduled        | Live (success) / Scheduled (info)     |
// | A code with no go-live time    | Not live yet (neutral)                |
// | A code ended / paused / retired| Ended (neutral) / Paused (warning) / Replaced (neutral) |
// | Commission on hold / payable   | On hold (neutral) / Payable (warning) |
// | Commission paid / cancelled    | Paid (success) / Cancelled (danger): refunded or not counted, reason under it |
// | A payout cancelled             | Cancelled (danger), else Paid (success) |

const STAGE_TONE: Record<InfluencerStage, 'neutral' | 'info' | 'warning' | 'success'> = {
  RESEARCHING: 'neutral',
  SHORTLISTED: 'neutral',
  CONTACTED: 'info',
  NEGOTIATING: 'info',
  ONBOARDING: 'warning',
  PARTNER: 'success',
  PAUSED: 'neutral',
  DECLINED: 'neutral',
};

export function StageBadge({ stage }: { stage: InfluencerStage }) {
  return <Badge tone={STAGE_TONE[stage]}>{stageLabel(stage)}</Badge>;
}

const COUPON_BADGE: Record<CouponStatus, { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' }> = {
  LIVE: { label: 'Live', tone: 'success' },
  SCHEDULED: { label: 'Scheduled', tone: 'info' },
  WAITING: { label: 'Not live yet', tone: 'neutral' },
  ENDED: { label: 'Ended', tone: 'neutral' },
  PAUSED: { label: 'Paused', tone: 'warning' },
  RETIRED: { label: 'Replaced', tone: 'neutral' },
};

export function CouponStatusBadge({ status }: { status: CouponStatus }) {
  const b = COUPON_BADGE[status];
  return <Badge tone={b.tone}>{b.label}</Badge>;
}

/** Our discount coupons (pos-backend D77): the same words and colours as influencer codes. */
const DISCOUNT_COUPON_BADGE: Record<DiscountCouponStatus, { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' }> = {
  LIVE: COUPON_BADGE.LIVE,
  SCHEDULED: COUPON_BADGE.SCHEDULED,
  ENDED: COUPON_BADGE.ENDED,
  PAUSED: COUPON_BADGE.PAUSED,
  ARCHIVED: { label: 'Archived', tone: 'neutral' },
};

export function DiscountCouponStatusBadge({ status }: { status: DiscountCouponStatus }) {
  const b = DISCOUNT_COUPON_BADGE[status];
  return <Badge tone={b.tone}>{b.label}</Badge>;
}

/** An app file for the website (pos-backend D78): On the website (success), else what became of it (neutral). */
export function AppReleaseStatusBadge({ status }: { status: AppRelease['status'] | 'BUSY' }) {
  if (status === 'BUSY') return <Badge tone="info">Putting it on…</Badge>;
  if (status === 'LIVE') return <Badge tone="success">On the website</Badge>;
  return <Badge tone="neutral">{status === 'KEPT' ? 'Not on the website' : 'File deleted'}</Badge>;
}

const SALE_BADGE: Record<SaleState, { label: string; tone: 'neutral' | 'warning' | 'success' | 'danger' }> = {
  ON_HOLD: { label: 'On hold', tone: 'neutral' },
  PAYABLE: { label: 'Payable', tone: 'warning' },
  PAID: { label: 'Paid', tone: 'success' },
  VOID: { label: 'Cancelled', tone: 'danger' },
};

export function SaleStateBadge({ state }: { state: SaleState }) {
  const b = SALE_BADGE[state];
  return <Badge tone={b.tone}>{b.label}</Badge>;
}

export function PayoutStatusBadge({ cancelledAt }: { cancelledAt: string | null }) {
  return cancelledAt ? <Badge tone="danger">Cancelled</Badge> : <Badge tone="success">Paid</Badge>;
}
