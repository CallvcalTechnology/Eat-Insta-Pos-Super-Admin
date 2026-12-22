"use client";

// One account's plan, as our admin manages it (pos-backend D62): what the app is told now, every
// period it paid for or was given, every payment, and the changes: give a plan by hand, move a
// period's end, revoke it, restore it.

import * as React from "react";
import { Ban, CalendarClock, Gift, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Facts, SectionCard } from "@/components/frame/detail-page";
import { RecordLink } from "@/components/shell/record-link";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { RowMenu, RowMenuItem } from "@/components/ui/menu";
import { Select } from "@/components/ui/select";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import type { AccountSubscription, PeriodView, PlanPeriod } from "@/lib/api/types";
import { formErrors, describeError } from "@/lib/describe-error";
import { displayText, formatDate, formatDateTime } from "@/lib/format";
import { useAccountSubscription, useGivePlan, usePeriodChange, usePlans } from "@/lib/hooks/subscriptions";
import { paymentAmount, periodLabel, providerLabel } from "@/lib/payments";
import { PaymentStatusBadge, PeriodStateBadge, TierBadge, periodSpan } from "./cells";

type Change = { kind: "revoke" | "end"; period: PeriodView } | { kind: "give" } | null;

export function AccountPlan({ userId }: { userId: string }) {
  const query = useAccountSubscription(userId);
  const [change, setChange] = React.useState<Change>(null);
  const restore = usePeriodChange();

  if (query.isLoading) return <LoadingState label="Loading the plan…" />;
  if (query.isError || !query.data) {
    return <ErrorState title="Could not load the plan" description={describeError(query.error)} onRetry={() => void query.refetch()} />;
  }
  const s = query.data;
  return (
    <>
      <SectionCard
        title="Plan now"
        actions={
          s.user.deleted ? null : (
            <Button variant="primary" onClick={() => setChange({ kind: "give" })}>
              <Gift /> Give a plan
            </Button>
          )
        }
      >
        <Facts
          rows={[
            { label: "What the app allows", value: <TierBadge tier={s.access.tier} /> },
            { label: "One-time plan", value: s.access.offlineForLife ? "Yes, for life" : "No" },
            ...(s.lockedPages
              ? [{ label: "Locked pages in the app", value: s.lockedPages.length === 0 ? "None" : s.lockedPages.map(pageLabel).join(", ") }]
              : []),
            {
              label: "Monthly / yearly paid until",
              value: s.access.cloudUntil ? formatDate(s.access.cloudUntil) : "—",
            },
            {
              label: "Billing",
              value: s.user.billing === "MANUAL" ? "Manual (collected by Eatinsta): the app allows everything" : "In the app",
            },
          ]}
        />
      </SectionCard>

      <SectionCard title="Periods" flush>
        {s.periods.length === 0 ? (
          <EmptyState title="No periods" description="A payment, or a plan you give, adds one." />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Plan</TH>
                <TH>Dates</TH>
                <TH>State</TH>
                <TH className="hidden lg:table-cell">Paid via</TH>
                <TH align="right" />
              </tr>
            </THead>
            <tbody>
              {s.periods.map((p) => (
                <TR key={p.id}>
                  <TD className="font-semibold">{displayText(p.planName)}</TD>
                  <TD className="whitespace-nowrap text-[12px]">
                    {periodSpan(p)}
                    {p.originalEndsAt ? (
                      <span className="block text-fg-muted">was to end {formatDate(p.originalEndsAt)}</span>
                    ) : null}
                  </TD>
                  <TD>
                    <PeriodStateBadge state={p.state} />
                    {p.revokedReason ? <span className="block text-[12px] text-fg-muted">{displayText(p.revokedReason)}</span> : null}
                  </TD>
                  <TD className="hidden text-[12px] lg:table-cell">
                    <RecordLink href={`/payments/${p.paymentId}`}>{providerLabel(p.provider)}</RecordLink>
                  </TD>
                  <TD align="right">
                    {s.user.deleted ? null : (
                      <RowMenu label={`Actions for ${displayText(p.planName)}`}>
                        {p.state === "REVOKED" ? (
                          <RowMenuItem onSelect={() => restore.mutate({ kind: "restore", id: p.id }, { onError: (e) => toast.error(describeError(e)) })}>
                            <RotateCcw /> Restore
                          </RowMenuItem>
                        ) : (
                          <>
                            {!p.lifetime ? (
                              <RowMenuItem onSelect={() => setChange({ kind: "end", period: p })}>
                                <CalendarClock /> Change end date
                              </RowMenuItem>
                            ) : null}
                            <RowMenuItem danger onSelect={() => setChange({ kind: "revoke", period: p })}>
                              <Ban /> Revoke
                            </RowMenuItem>
                          </>
                        )}
                      </RowMenu>
                    )}
                  </TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </SectionCard>

      <PaymentsCard payments={s.payments} />

      {change?.kind === "give" ? <GiveDialog account={s} onClose={() => setChange(null)} /> : null}
      {change?.kind === "revoke" ? <RevokeDialog period={change.period} onClose={() => setChange(null)} /> : null}
      {change?.kind === "end" ? <EndDialog period={change.period} onClose={() => setChange(null)} /> : null}
    </>
  );
}

const PAGE_LABELS: Record<string, string> = {
  REPORTS: "Reports",
  EARNINGS: "Earnings",
  ANALYTICS: "Home analytics",
  PURCHASE_ORDERS: "Purchase orders",
  INVENTORY: "Inventory",
  CUSTOMERS: "Customers",
  LOYALTY: "Loyalty",
  AI_ASSISTANT: "AI assistant",
  KITCHEN_DISPLAY: "Kitchen display",
  LABEL_PRINTING: "Label printing",
};
const pageLabel = (key: string) => PAGE_LABELS[key] ?? key;

function PaymentsCard({ payments }: { payments: AccountSubscription["payments"] }) {
  return (
    <SectionCard title="Payments" flush>
      {payments.length === 0 ? (
        <EmptyState title="No payments" description="Payments made in the app, and plans you give, show here." />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Date</TH>
              <TH>Plan</TH>
              <TH align="right">Amount</TH>
              <TH>Status</TH>
              <TH className="hidden lg:table-cell">Paid via</TH>
            </tr>
          </THead>
          <tbody>
            {payments.map((p) => (
              <TR key={p.id}>
                <TD className="whitespace-nowrap text-[12px] text-fg-muted">
                  <RecordLink href={`/payments/${p.id}`}>{formatDateTime(p.paidAt ?? p.createdAt)}</RecordLink>
                </TD>
                <TD>
                  {displayText(p.planName)} · {periodLabel(p.period)}
                  {p.adminNote ? <span className="block text-[12px] text-fg-muted">{displayText(p.adminNote)}</span> : null}
                </TD>
                <TD align="right" className="tabular font-semibold">
                  {paymentAmount(p)}
                </TD>
                <TD>
                  <PaymentStatusBadge status={p.status} />
                </TD>
                <TD className="hidden text-[12px] text-fg-muted lg:table-cell">
                  {providerLabel(p.provider)}
                  {p.recordedByName ? ` · ${displayText(p.recordedByName)}` : ""}
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}

const PERIODS: { value: PlanPeriod; label: string }[] = [
  { value: "MONTH", label: "One month" },
  { value: "YEAR", label: "One year" },
  { value: "LIFETIME", label: "One-time (for life)" },
];

function rupeesToPaise(text: string): number | null {
  const t = text.trim();
  if (t === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}

function GiveDialog({ account, onClose }: { account: AccountSubscription; onClose: () => void }) {
  const plans = usePlans(false);
  const give = useGivePlan();
  const [picked, setPicked] = React.useState("");
  // While plans are paused (pos-backend D77) the one-time payment is usually all there is: picked for you.
  const only = plans.data?.length === 1 ? plans.data[0] : undefined;
  const planId = picked || only?.id || "";
  const plan = plans.data?.find((p) => p.id === planId);
  // The one-time payment is given for life only.
  const periods = plan?.kind === "ONE_TIME" ? PERIODS.filter((p) => p.value === "LIFETIME") : PERIODS;
  const [chosenPeriod, setPeriod] = React.useState<PlanPeriod>("MONTH");
  const period = periods.some((p) => p.value === chosenPeriod) ? chosenPeriod : periods[0].value;
  const [amount, setAmount] = React.useState("");
  const [note, setNote] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string | undefined>>({});
  const paise = rupeesToPaise(amount);
  // The one-time (for life) period is bought once: an account that holds it cannot be given it again.
  const periodBlocked = period === "LIFETIME" && account.access.offlineForLife;
  const ready = planId !== "" && paise !== null && note.trim().length >= 3 && !periodBlocked;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow={displayText(account.user.name)} title="Give a plan">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready) return;
            give.mutate(
              { userId: account.user.id, body: { planId, period, amountMinor: paise!, note: note.trim() } },
              {
                onSuccess: onClose,
                onError: (err) => {
                  const f = formErrors(err, "Could not give the plan.");
                  setErrors({ ...f.fields, form: f.message ?? undefined });
                },
              },
            );
          }}
        >
          <p className="mb-4 text-sm text-fg-muted">
            For a plan paid outside the app (cash, bank transfer) or given free. A monthly or yearly period starts when the one running now ends.
          </p>
          <div className="grid gap-4">
            <Field label="Plan" htmlFor="give-plan" required error={errors.planId}>
              <Select
                id="give-plan"
                value={planId}
                onValueChange={setPicked}
                placeholder={plans.isLoading ? "Loading…" : plans.data?.length === 0 ? "Create the one-time payment in Settings first" : "Pick a plan"}
                options={(plans.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
              />
            </Field>
            <Field
              label="Length"
              htmlFor="give-period"
              required
              error={errors.period ?? (periodBlocked ? "This account already holds it for life" : undefined)}
            >
              <Select
                id="give-period"
                value={period}
                onValueChange={(v) => setPeriod(v as PlanPeriod)}
                options={periods.map((p) => ({ ...p, disabled: p.value === "LIFETIME" && account.access.offlineForLife }))}
              />
            </Field>
            <Field
              label="Amount collected (₹, GST included)"
              htmlFor="give-amount"
              error={errors.amountMinor ?? (paise === null ? "Rupees, like 499 or 499.50" : undefined)}
              hint="Leave empty or 0 for a free plan."
            >
              <Input id="give-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Note" htmlFor="give-note" required error={errors.note} hint="How it was paid, or why it is free. Kept with the payment.">
              <Textarea id="give-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </div>
          {errors.form ? <p className="mt-3 text-sm text-danger">{errors.form}</p> : null}
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" onClick={onClose} disabled={give.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!ready} loading={give.isPending}>
              Give plan
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RevokeDialog({ period, onClose }: { period: PeriodView; onClose: () => void }) {
  const change = usePeriodChange();
  const [reason, setReason] = React.useState("");
  const [error, setError] = React.useState<string | undefined>();
  const ready = reason.trim().length >= 3;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow={displayText(period.planName)} title="Revoke this period">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready) return;
            change.mutate(
              { kind: "revoke", id: period.id, reason: reason.trim() },
              {
                onSuccess: onClose,
                onError: (err) => {
                  const f = formErrors(err, "Could not revoke it.");
                  setError(f.fields.reason ?? f.message ?? undefined);
                },
              },
            );
          }}
        >
          <p className="mb-4 text-sm text-fg-muted">
            It stops counting at once; the app sees it at its next check. The money is not returned: refund the payment separately. When payment is Required and nothing else is paid, the account&apos;s key is withdrawn too.
          </p>
          <Field label="Why" htmlFor="revoke-reason" required error={error} hint="A few words a colleague can read later.">
            <Textarea id="revoke-reason" autoFocus value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" onClick={onClose} disabled={change.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={!ready} loading={change.isPending}>
              Revoke
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** yyyy-mm-dd for a date input, in the browser's own day. */
const dayOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function EndDialog({ period, onClose }: { period: PeriodView; onClose: () => void }) {
  const change = usePeriodChange();
  const [day, setDay] = React.useState(period.endsAt ? dayOf(period.endsAt) : "");
  const [reason, setReason] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string | undefined>>({});
  const ready = day !== "" && reason.trim().length >= 3;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow={displayText(period.planName)} title="Change end date">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready) return;
            // The end of the chosen day, as the old end kept its time of day.
            const old = period.endsAt ? new Date(period.endsAt) : new Date();
            const [y, m, d] = day.split("-").map(Number);
            const endsAt = new Date(y!, m! - 1, d!, old.getHours(), old.getMinutes(), old.getSeconds()).toISOString();
            change.mutate(
              { kind: "end", id: period.id, endsAt, reason: reason.trim() },
              {
                onSuccess: onClose,
                onError: (err) => {
                  const f = formErrors(err, "Could not change the end date.");
                  setErrors({ ...f.fields, form: f.message ?? undefined });
                },
              },
            );
          }}
        >
          <p className="mb-4 text-sm text-fg-muted">
            {`Now ${periodSpan(period)}. Periods bought after this one keep their own dates.`}
          </p>
          <div className="grid gap-4">
            <Field label="New end date" htmlFor="end-day" required error={errors.endsAt}>
              <Input id="end-day" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
            </Field>
            <Field label="Why" htmlFor="end-reason" required error={errors.reason} hint="A goodwill week, a correction…">
              <Textarea id="end-reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
            </Field>
          </div>
          {errors.form ? <p className="mt-3 text-sm text-danger">{errors.form}</p> : null}
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" onClick={onClose} disabled={change.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!ready} loading={change.isPending}>
              Save end date
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

