"use client";

// Plans as our admin manages them (pos-backend D62), for a whole account on the user's page or for one of
// its businesses on that business's own (D81): what the app is told now, every period that was paid for
// or given, every payment, and the changes: give a plan by hand, move a period's end, revoke it, restore it.

import * as React from "react";
import { Ban, CalendarClock, Gift, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { BusinessRefCell, BusinessStatusBadge, unusualState } from "@/components/business/cells";
import { Facts, SectionCard } from "@/components/frame/detail-page";
import { SkeletonFacts, SkeletonTable } from "@/components/frame/skeletons";
import { RecordLink } from "@/components/shell/record-link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { RowMenu, RowMenuItem } from "@/components/ui/menu";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import type { AccountSubscription, PeriodView } from "@/lib/api/types";
import { isHeld } from "@/lib/business";
import { formErrors, describeError } from "@/lib/describe-error";
import { displayText, formatDate, formatDateTime } from "@/lib/format";
import { useAccountSubscription, usePeriodChange } from "@/lib/hooks/subscriptions";
import { paymentAmount, periodLabel, providerLabel } from "@/lib/payments";
import { PaymentStatusBadge, PeriodStateBadge, TestPaymentBadge, TierBadge, periodSpan } from "./cells";
import { GivePlanDialog } from "./give-plan-dialog";

type Change = { kind: "revoke" | "end"; period: PeriodView } | { kind: "give" } | null;

const FOR_LIFE = (yes: boolean) => (yes ? "Yes, for life" : "No");
const BY_HAND = "Manual (collected by Eatinsta): the app allows everything";

/** Grey blocks where the plan and its periods go. */
export function SkeletonPlan() {
  return (
    <div role="status" aria-label="Loading the plan…" className="space-y-4">
      <SkeletonFacts rows={5} action="md" />
      <Card className="overflow-hidden">
        <SkeletonTable cols={[4, 4, 2, 2, 1]} rowHeight={44} rows={2} label="Loading periods…" />
      </Card>
    </div>
  );
}

/** `businessId`: only what that business has; a plan given there is for it. */
export function AccountPlan({ userId, businessId }: { userId: string; businessId?: string }) {
  const query = useAccountSubscription(userId, businessId);
  const [change, setChange] = React.useState<Change>(null);
  const restore = usePeriodChange();

  if (query.isLoading) return <SkeletonPlan />;
  if (query.isError || !query.data) {
    return <ErrorState title="Could not load the plan" description={describeError(query.error)} onRetry={() => void query.refetch()} />;
  }
  const s = query.data;
  const wholeAccount = businessId === undefined;
  const give = s.user.deleted ? null : (
    <Button variant="primary" onClick={() => setChange({ kind: "give" })}>
      <Gift /> Give a plan
    </Button>
  );
  return (
    <>
      {wholeAccount && s.businesses.length > 0 ? <PlansByBusiness account={s} actions={give} /> : <PlanNow account={s} businessId={businessId} actions={give} />}

      <SectionCard title="Periods" flush>
        {s.periods.length === 0 ? (
          <EmptyState title="No periods" description="A payment, or a plan you give, adds one." />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Plan</TH>
                {wholeAccount ? <TH>Business</TH> : null}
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
                  {wholeAccount ? (
                    <TD className="max-w-52">
                      <BusinessRefCell business={p.business} tab="subscription" />
                    </TD>
                  ) : null}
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

      <PaymentsCard payments={s.payments} byBusiness={wholeAccount} />

      {change?.kind === "give" ? <GivePlanDialog account={s} businessId={businessId} onClose={() => setChange(null)} /> : null}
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

function PlanNow({ account: s, businessId, actions }: { account: AccountSubscription; businessId?: string; actions: React.ReactNode }) {
  const business = s.businesses.find((b) => b.id === businessId);
  const paid = business?.paid ?? { lifetime: s.access.offlineForLife, cloudUntil: s.access.cloudUntil };
  return (
    <SectionCard title="Plan now" actions={actions}>
      <Facts
        rows={[
          {
            label: "What the app allows",
            value: <TierBadge tier={s.access.tier} />,
            hint: business && isHeld(business) ? `while it is ${unusualState(business)!.toLowerCase()}; what was paid for it counts again when it is open` : undefined,
          },
          { label: "One-time plan", value: FOR_LIFE(paid.lifetime) },
          ...(s.lockedPages
            ? [{ label: "Locked pages in the app", value: s.lockedPages.length === 0 ? "None" : s.lockedPages.map(pageLabel).join(", ") }]
            : []),
          { label: "Monthly / yearly paid until", value: paid.cloudUntil ? formatDate(paid.cloudUntil) : "—" },
          { label: "Billing", value: s.user.billing === "MANUAL" ? BY_HAND : "In the app" },
        ]}
      />
    </SectionCard>
  );
}

/** Each business pays for itself (D81), so an account's plan is a line for each. */
function PlansByBusiness({ account: s, actions }: { account: AccountSubscription; actions: React.ReactNode }) {
  return (
    <SectionCard title="Plan now" flush actions={actions}>
      <Table>
        <THead>
          <tr>
            <TH>Business</TH>
            <TH>What the app allows</TH>
            <TH className="hidden md:table-cell">One-time plan</TH>
            <TH className="hidden lg:table-cell">Monthly / yearly paid until</TH>
          </tr>
        </THead>
        <tbody>
          {s.businesses.map((b) => (
            <TR key={b.id}>
              <TD className="max-w-64">
                <BusinessRefCell business={b} tab="subscription" />
              </TD>
              <TD>
                <span className="inline-flex flex-wrap items-center gap-2">
                  <TierBadge tier={b.access.tier} />
                  {unusualState(b) ? <BusinessStatusBadge status={b.status} notStarted={b.notStarted} /> : null}
                </span>
              </TD>
              <TD className="hidden md:table-cell">{FOR_LIFE(b.paid.lifetime)}</TD>
              <TD className="hidden whitespace-nowrap lg:table-cell">{b.paid.cloudUntil ? formatDate(b.paid.cloudUntil) : "—"}</TD>
            </TR>
          ))}
        </tbody>
      </Table>
      {s.user.billing === "MANUAL" ? <p className="border-t border-border px-5 py-3 text-[12.5px] text-fg-muted">Billing: {BY_HAND}.</p> : null}
    </SectionCard>
  );
}

function PaymentsCard({ payments, byBusiness }: { payments: AccountSubscription["payments"]; byBusiness: boolean }) {
  return (
    <SectionCard title="Payments" flush>
      {payments.length === 0 ? (
        <EmptyState title="No payments" description="Payments made in the app, and plans you give, show here." />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Date</TH>
              {byBusiness ? <TH className="hidden md:table-cell">Business</TH> : null}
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
                {byBusiness ? (
                  <TD className="hidden max-w-52 md:table-cell">
                    <BusinessRefCell business={p.business} tab="subscription" />
                  </TD>
                ) : null}
                <TD>
                  {displayText(p.planName)} · {periodLabel(p.period)}
                  {p.adminNote ? <span className="block text-[12px] text-fg-muted">{displayText(p.adminNote)}</span> : null}
                </TD>
                <TD align="right" className="tabular font-semibold">
                  {paymentAmount(p)}
                </TD>
                <TD>
                  <span className="flex flex-wrap gap-1">
                    <PaymentStatusBadge status={p.status} />
                    {p.sandbox ? <TestPaymentBadge /> : null}
                  </span>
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
            It stops counting at once; the app sees it at its next check. The money is not returned: refund the payment separately. When payment is Required and nothing else was paid for the same business, that business&apos;s key is withdrawn too. The owner&apos;s other businesses go on.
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

