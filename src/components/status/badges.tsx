// Every state the admin shows, with its one word and its one colour
// (EATINSTA_O1 plan, W2). Pages never pick a tone or write a state's word
// themselves: they render these, so a state reads the same on every screen.
//
// | State                    | Badge                                   |
// |--------------------------|-----------------------------------------|
// | Active key               | Active (success)                        |
// | Revoked key              | Revoked (danger)                        |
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
// The uploader's clock uses ClockBadge, as an install's does.

import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { clockOffText } from '@/lib/format';
import type {
  KeyStatus,
  RestaurantSummary,
  SyncDeviceStatus,
  SyncRestaurantStatus,
  Verification,
} from '@/lib/api/types';

export function KeyStatusBadge({ status }: { status: KeyStatus }) {
  return status === 'REVOKED' ? <Badge tone="danger">Revoked</Badge> : <Badge tone="success">Active</Badge>;
}

export function VerificationBadge({ verification }: { verification: Verification }) {
  if (verification === 'GOOGLE') return <Badge tone="success">Verified · Google</Badge>;
  // 'PHONE' is what an install verified BEFORE O2 made Google the only way in
  // (EATINSTA_O2_GOOGLE_ONLY_PLAN): the server can still answer it for such a
  // row, so it is still drawn — named by the method, not by the SMS that is gone.
  if (verification === 'PHONE') return <Badge tone="success">Verified · phone</Badge>;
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

/** Whether an offline store sends its sales to Eatinsta; the store's page says more. */
export function SalesUploadBadge({ online }: { online: { status: SyncRestaurantStatus } | null }) {
  if (!online) return <Badge tone="neutral">Off</Badge>;
  if (online.status === 'ERASED') return <Badge tone="warning">Erased</Badge>;
  return <Badge tone="success">On</Badge>;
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
