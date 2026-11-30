// Every state the admin shows, with its one word and its one colour
// (EATINSTA_O1 plan, W2). Pages never pick a tone or write a state's word
// themselves: they render these, so a state reads the same on every screen.
//
// | State                    | Badge                                   |
// |--------------------------|-----------------------------------------|
// | Active key               | Active (success)                        |
// | Revoked key              | Revoked (danger)                        |
// | Verified                 | Verified · Google / Verified · SMS (success) |
// | Not verified             | Not verified (neutral)                  |
// | Clock skew over 600 s    | Clock off <n> d/h/min (warning)         |
// | Consent withdrawn        | Withdrawn (warning)                     |
// | Erased by our admin      | Erased by us (warning)                  |
// | activeRestaurants > 1    | <n> active restaurants (warning)        |

import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { clockOffText } from '@/lib/format';
import type { KeyStatus, Verification } from '@/lib/api/types';

export function KeyStatusBadge({ status }: { status: KeyStatus }) {
  return status === 'REVOKED' ? <Badge tone="danger">Revoked</Badge> : <Badge tone="success">Active</Badge>;
}

export function VerificationBadge({ verification }: { verification: Verification }) {
  if (verification === 'GOOGLE') return <Badge tone="success">Verified · Google</Badge>;
  if (verification === 'PHONE') return <Badge tone="success">Verified · SMS</Badge>;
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
  return <Badge tone="warning">{count} active restaurants</Badge>;
}
