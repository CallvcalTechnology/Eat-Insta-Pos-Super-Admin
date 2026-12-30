"use client";

// One payment (pos-backend D62): what was bought, by whom, through what, the period it bought, its
// refund, and its history. A Razorpay order that never completed can be re-checked with Razorpay; a
// Razorpay payment can be refunded, whole or in part. App Store and Google Play refunds are made
// by the store, and a plan given by hand is revoked on the user's Subscription tab.

import * as React from "react";
import { useParams } from "next/navigation";
import { Download, RefreshCw, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { BusinessRefCell } from "@/components/business/cells";
import { DetailPage, Facts, SectionCard } from "@/components/frame/detail-page";
import { RecordLink } from "@/components/shell/record-link";
import { useShell } from "@/components/shell/shell-context";
import { PaymentStatusBadge, PeriodStateBadge, TestPaymentBadge, periodSpan } from "@/components/subscriptions/cells";
import { EventTable } from "@/components/subscriptions/event-table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { rupees } from "@/lib/analytics/format";
import { platformApi } from "@/lib/api/endpoints";
import type { PaymentDetail } from "@/lib/api/types";
import { downloadBlob } from "@/lib/csv";
import { describeError, formErrors } from "@/lib/describe-error";
import { displayText, formatDateTime } from "@/lib/format";
import { useEvents } from "@/lib/hooks/events";
import { usePayment, useRecheckPayment, useRefundPayment } from "@/lib/hooks/subscriptions";
import { paymentAmount, periodLabel, playReportLabel, providerLabel } from "@/lib/payments";

export default function PaymentPage() {
  const { id } = useParams<{ id: string }>();
  const query = usePayment(id);
  const p = query.data;
  const recheck = useRecheckPayment();
  const [refunding, setRefunding] = React.useState(false);
  const mayEvents = useShell()?.me.permissions.includes("events") ?? false;

  return (
    <DetailPage
      title={p ? `${displayText(p.planName)} · ${periodLabel(p.period)}` : "Payment"}
      subtitle={p ? `${paymentAmount(p)} · ${providerLabel(p.provider)}` : undefined}
      query={query}
      loadingLabel="Loading the payment…"
      actions={
        p ? (
          <>
            {p.can.recheck ? (
              <Button loading={recheck.isPending} onClick={() => recheck.mutate(p.id)}>
                <RefreshCw /> Re-check with Razorpay
              </Button>
            ) : null}
            {p.can.refund ? (
              <Button variant="danger" onClick={() => setRefunding(true)}>
                <Undo2 /> Refund
              </Button>
            ) : null}
          </>
        ) : null
      }
    >
      {p ? (
        <>
          <SectionCard title="Payment">
            <Facts
              rows={[
                {
                  label: "Status",
                  value: (
                    <span className="flex flex-wrap gap-1">
                      <PaymentStatusBadge status={p.status} />
                      {p.sandbox ? <TestPaymentBadge /> : null}
                    </span>
                  ),
                  hint: p.sandbox ? "Bought with a store test account. Not counted in earnings." : undefined,
                },
                {
                  label: "Owner",
                  value: (
                    <RecordLink href={`/users/${p.user.id}?tab=plan`} className="font-semibold">
                      {displayText(p.user.name)}
                    </RecordLink>
                  ),
                  hint: displayText(p.user.email),
                },
                { label: "Business", value: <BusinessRefCell business={p.business} tab="subscription" /> },
                { label: "Plan", value: `${displayText(p.planName)} · ${periodLabel(p.period)}` },
                {
                  label: "Amount",
                  value: paymentAmount(p),
                  hint: p.couponCode
                    ? `${p.codeSource === "DISCOUNT" ? "Discount coupon" : p.codeSource === "INFLUENCER" ? "Influencer code" : "Code"} ${p.couponCode}: list ${rupees(p.listPriceMinor ?? 0)}, ${rupees(p.discountMinor)} off`
                    : undefined,
                },
                { label: "Paid via", value: providerLabel(p.provider) },
                { label: "Made", value: formatDateTime(p.createdAt) },
                { label: "Paid", value: formatDateTime(p.paidAt) },
                ...(p.razorpayOrderId ? [{ label: "Razorpay order", value: <span className="font-mono text-xs">{p.razorpayOrderId}</span> }] : []),
                ...(p.razorpayPaymentId ? [{ label: "Razorpay payment", value: <span className="font-mono text-xs">{p.razorpayPaymentId}</span> }] : []),
                ...(p.storeTransactionId
                  ? [{ label: "Store transaction", value: <span className="font-mono text-xs">{p.storeTransactionId}</span>, hint: p.storeProductId ?? undefined }]
                  : []),
                ...(p.provider === "MANUAL"
                  ? [{ label: "Recorded by", value: displayText(p.recordedByName), hint: displayText(p.adminNote) }]
                  : []),
                ...(p.refundedAt || p.refundedMinor
                  ? [
                      {
                        label: "Refunded",
                        value: `${rupees(p.status === "REFUNDED" && !p.refundedMinor ? p.amountMinor : (p.refundedMinor ?? 0))} on ${formatDateTime(p.refundedAt)}`,
                        hint: displayText(p.refundReason),
                      },
                    ]
                  : []),
                ...(playReportLabel(p) ? [{ label: "Google Play", value: playReportLabel(p)!.label, hint: playReportLabel(p)!.detail }] : []),
              ]}
            />
          </SectionCard>
          <SectionCard title="Period it bought">
            {p.paidPeriod ? (
              <Facts
                rows={[
                  { label: "State", value: <PeriodStateBadge state={p.paidPeriod.state} /> },
                  { label: "Dates", value: periodSpan(p.paidPeriod) },
                  ...(p.paidPeriod.revokedReason ? [{ label: "Revoked because", value: displayText(p.paidPeriod.revokedReason) }] : []),
                ]}
              />
            ) : (
              <EmptyState title="No period" description="A payment buys its period once it is paid." />
            )}
          </SectionCard>
          {p.invoice || p.invoicePending ? <InvoiceCard payment={p} /> : null}
          {mayEvents ? <PaymentEvents paymentId={p.id} /> : null}
          {refunding ? <RefundDialog payment={p} onClose={() => setRefunding(false)} /> : null}
        </>
      ) : null}
    </DetailPage>
  );
}

/** Our GST tax invoice for the payment (D102), emailed to the owner; or why it is not made yet. */
function InvoiceCard({ payment }: { payment: PaymentDetail }) {
  const invoice = payment.invoice;
  const [busy, setBusy] = React.useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const { fileName, pdfBase64 } = await platformApi.payments.invoice(payment.id);
      downloadBlob(fileName, new Blob([Uint8Array.from(atob(pdfBase64), (c) => c.charCodeAt(0))], { type: "application/pdf" }));
    } catch (e) {
      toast.error(describeError(e));
    } finally {
      setBusy(false);
    }
  };
  if (!invoice) {
    return (
      <SectionCard title="Tax invoice">
        <EmptyState title="Not made yet" description={payment.invoicePending?.held ? "GST invoices are switched off. Turn them on in Server settings, under Email, once the CA has confirmed them; this payment then gets its invoice." : `${payment.invoicePending?.error ? `${payment.invoicePending.error}. ` : ""}Tried again every hour.`} />
      </SectionCard>
    );
  }
  return (
    <SectionCard
      title="Tax invoice"
      actions={
        <Button size="sm" loading={busy} onClick={() => void download()}>
          <Download /> Download PDF
        </Button>
      }
    >
      <Facts
        rows={[
          { label: "Number", value: invoice.number },
          { label: "Made", value: formatDateTime(invoice.issuedAt) },
          { label: "Billed to", value: displayText(invoice.buyerName), hint: invoice.buyerGstin ? `GSTIN ${invoice.buyerGstin}` : "Not registered for GST" },
          { label: "Total", value: rupees(invoice.totalMinor), hint: `GST ${rupees(invoice.taxMinor)} included` },
          {
            label: "Emailed",
            value: invoice.emailedAt ? formatDateTime(invoice.emailedAt) : "Not yet",
            hint: invoice.emailedAt ? displayText(invoice.emailedTo) : (invoice.emailError ?? undefined),
          },
        ]}
      />
    </SectionCard>
  );
}

function PaymentEvents({ paymentId }: { paymentId: string }) {
  const query = useEvents({ paymentId, limit: 100 });
  const rows = query.data?.items ?? [];
  return (
    <SectionCard title="History" flush>
      {rows.length === 0 ? (
        <EmptyState title="No events" description="Checkouts, payments and refunds of this payment show here." />
      ) : (
        <EventTable items={rows} showUser={false} />
      )}
    </SectionCard>
  );
}

function RefundDialog({ payment, onClose }: { payment: PaymentDetail; onClose: () => void }) {
  const refund = useRefundPayment();
  const left = payment.can.refundableMinor;
  const [amount, setAmount] = React.useState((left / 100).toFixed(2));
  const [reason, setReason] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string | undefined>>({});
  const t = amount.trim();
  const paise = /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : null;
  const valid = paise !== null && paise > 0 && paise <= left;
  const ready = valid && reason.trim().length >= 3;
  const whole = paise === left;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow={displayText(payment.user.name)} title="Refund through Razorpay">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready) return;
            refund.mutate(
              { id: payment.id, amountMinor: whole ? undefined : paise!, reason: reason.trim() },
              {
                onSuccess: onClose,
                onError: (err) => {
                  const f = formErrors(err, "Could not refund it.");
                  setErrors({ ...f.fields, form: f.message ?? undefined });
                },
              },
            );
          }}
        >
          <p className="mb-4 text-sm text-fg-muted">
            {`Razorpay returns the money to how they paid. ${rupees(left)} is left to refund. A full refund withdraws the plan at once; a part refund keeps it.`}
          </p>
          <div className="grid gap-4">
            <Field
              label="Amount (₹)"
              htmlFor="refund-amount"
              required
              error={errors.amountMinor ?? (t !== "" && !valid ? `Between ₹0.01 and ${rupees(left)}` : undefined)}
            >
              <Input id="refund-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <Field label="Why" htmlFor="refund-reason" required error={errors.reason} hint="Kept in the audit log and sent to Razorpay as a note.">
              <Textarea id="refund-reason" autoFocus value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
            </Field>
          </div>
          {errors.form ? <p className="mt-3 text-sm text-danger">{errors.form}</p> : null}
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" onClick={onClose} disabled={refund.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={!ready} loading={refund.isPending}>
              {whole ? "Refund in full" : "Refund part"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
