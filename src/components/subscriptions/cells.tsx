"use client";

// How a payment, a paid period and a plan tier read in the console (pos-backend D62).

import { Badge } from "@/components/ui/badge";
import type { PaymentStatus, PeriodView, PlanTier } from "@/lib/api/types";
import { formatDate } from "@/lib/format";

type Tone = "success" | "warning" | "neutral" | "info" | "danger";

export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone: Tone }> = {
  PAID: { label: "Paid", tone: "success" },
  CREATED: { label: "Not completed", tone: "neutral" },
  FAILED: { label: "Failed", tone: "warning" },
  REFUNDED: { label: "Refunded", tone: "warning" },
};

/** A Google Play test user's, or an Apple TestFlight or sandbox, purchase: no money came in. */
export function TestPaymentBadge() {
  return (
    <Badge tone="info" title="Bought with a store test account. Not counted in earnings.">
      Test
    </Badge>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const s = PAYMENT_STATUS[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

const PERIOD_STATE: Record<PeriodView["state"], { label: string; tone: Tone }> = {
  RUNNING: { label: "Running", tone: "success" },
  UPCOMING: { label: "Starts later", tone: "info" },
  ENDED: { label: "Ended", tone: "neutral" },
  REVOKED: { label: "Revoked", tone: "danger" },
};

export function PeriodStateBadge({ state }: { state: PeriodView["state"] }) {
  const s = PERIOD_STATE[state];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

const TIER: Record<PlanTier, { label: string; tone: Tone }> = {
  CLOUD: { label: "Cloud (monthly/yearly)", tone: "success" },
  OFFLINE: { label: "Offline (one-time)", tone: "info" },
  FREE: { label: "Free", tone: "neutral" },
};

export function TierBadge({ tier }: { tier: PlanTier }) {
  const t = TIER[tier];
  return <Badge tone={t.tone}>{t.label}</Badge>;
}

/** "12 Jan 2027 – 12 Feb 2027", or "From 12 Jan 2027, for life". */
export function periodSpan(p: Pick<PeriodView, "startsAt" | "endsAt" | "lifetime">): string {
  return p.lifetime ? `From ${formatDate(p.startsAt)}, for life` : `${formatDate(p.startsAt)} – ${formatDate(p.endsAt)}`;
}
