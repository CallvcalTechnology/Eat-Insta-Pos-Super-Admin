// How our discount coupons (pos-backend D77) read in the console, and the same price arithmetic the
// server uses, for the dialog's preview only: the server prices every order itself.

import { rupees } from '@/lib/analytics/format';
import type { DiscountCoupon, DiscountCouponKind, DiscountCouponStatus } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { percent } from '@/lib/marketing';

export const DISCOUNT_COUPON_STATUSES: ReadonlyArray<{ value: DiscountCouponStatus; label: string }> = [
  { value: 'LIVE', label: 'Live' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'ENDED', label: 'Ended' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'ARCHIVED', label: 'Archived' },
];

export const DISCOUNT_KINDS: ReadonlyArray<{ value: DiscountCouponKind; label: string }> = [
  { value: 'PERCENT', label: 'Percentage off' },
  { value: 'AMOUNT', label: 'Amount off (₹)' },
];

/** "25% off", "₹1,500.00 off". */
export function discountText(c: Pick<DiscountCoupon, 'kind' | 'percentOff' | 'amountOffMinor'>): string {
  return c.kind === 'PERCENT' ? `${percent(c.percentOff)} off` : `${rupees(c.amountOffMinor ?? 0)} off`;
}

/** When a coupon works, in words. */
export function windowText(c: Pick<DiscountCoupon, 'validFrom' | 'validTo'>): string {
  if (!c.validFrom && !c.validTo) return 'Any time';
  if (!c.validTo) return `From ${formatDateTime(c.validFrom)}`;
  if (!c.validFrom) return `Until ${formatDateTime(c.validTo)}`;
  return `${formatDateTime(c.validFrom)} → ${formatDateTime(c.validTo)}`;
}

/** Razorpay's smallest order: a coupon never leaves less than ₹1 to pay (as on the server). */
const MIN_ORDER_MINOR = 100;

/** What a coupon would leave to pay on `priceMinor`: percent rounded half up, never under ₹1. */
export function amountAfter(priceMinor: number, kind: DiscountCouponKind, value: number): { discountMinor: number; amountMinor: number } {
  const raw = kind === 'PERCENT' ? Math.round((priceMinor * value) / 100) : value;
  const discountMinor = Math.max(0, Math.min(raw, priceMinor - MIN_ORDER_MINOR));
  return { discountMinor, amountMinor: priceMinor - discountMinor };
}
