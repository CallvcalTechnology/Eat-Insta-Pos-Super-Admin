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
  MANUAL: "By Eatinsta",
};

export const providerLabel = (p: Payment["provider"]): string => PROVIDER[p ?? "RAZORPAY"];

/** "Razorpay order_…", "App Store 2000…", "Google Play GPA.…". Older rows have no provider. */
export function paymentReference(p: Payment): string {
  const via = PROVIDER[p.provider ?? "RAZORPAY"];
  if (p.provider === "MANUAL") return `${via} · recorded in the console`;
  return `${via} · ${p.razorpayOrderId ?? p.storeTransactionId ?? "—"}`;
}

export function paymentAmount(
  p: Pick<Payment, "amountMinor" | "currency">,
): string {
  if (p.currency === "INR") return rupees(p.amountMinor);
  return `${p.currency} ${(p.amountMinor / 100).toFixed(2)}`;
}

/** Where a Razorpay sale from Google Play's billing choice screen stands with Google Play. */
export function playReportLabel(
  p: Pick<Payment, "status" | "amountMinor" | "playReport">,
): { label: string; tone: "success" | "warning" | "neutral"; detail?: string } | null {
  const r = p.playReport;
  if (!r) return null;
  if (r.error) {
    return { label: "Google Play report failed", tone: "warning", detail: r.error };
  }
  if (!r.reportedAt) return { label: "Not yet reported to Google Play", tone: "neutral" };
  if (p.status === "REFUNDED" && (r.refundReportedMinor ?? 0) < p.amountMinor) {
    return { label: "Refund not yet reported to Google Play", tone: "neutral" };
  }
  return { label: "Reported to Google Play", tone: "success" };
}
