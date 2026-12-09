// How a subscription payment reads in the console: its period, where it was paid, and its amount
// in its own currency (App Store purchases can be in any currency; Razorpay is always INR).

import { rupees } from "@/lib/analytics/format";
import type { Payment, PlanPeriod } from "@/lib/api/types";

export const periodLabel = (p: PlanPeriod): string =>
  p === "LIFETIME" ? "lifetime" : p === "YEAR" ? "yearly" : "monthly";

const PROVIDER: Record<Payment["provider"], string> = {
  RAZORPAY: "Razorpay",
  APPLE: "App Store",
  GOOGLE_PLAY: "Google Play",
};

/** "Razorpay order_…", "App Store 2000…", "Google Play GPA.…". Older rows have no provider. */
export function paymentReference(p: Payment): string {
  const via = PROVIDER[p.provider ?? "RAZORPAY"];
  return `${via} · ${p.razorpayOrderId ?? p.storeTransactionId ?? "—"}`;
}

export function paymentAmount(
  p: Pick<Payment, "amountMinor" | "currency">,
): string {
  if (p.currency === "INR") return rupees(p.amountMinor);
  return `${p.currency} ${(p.amountMinor / 100).toFixed(2)}`;
}
