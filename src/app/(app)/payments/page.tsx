"use client";

// Payments (EATINSTA_O3 §6.6, D62): every subscription payment, newest first, searched, filtered and
// paged on the server, with the last 30 days' totals over it. A payment opens on its own page, where
// it can be re-checked with Razorpay or refunded. A Razorpay sale picked on Google Play's billing
// choice screen also shows whether Google Play has been told of it.

import * as React from "react";
import { CircleDollarSign, Hourglass, RotateCcw, Users } from "lucide-react";
import { BusinessRefCell } from "@/components/business/cells";
import { MetricBand, MetricCard } from "@/components/frame/metric-card";
import { rupeesWhole } from "@/lib/analytics/format";
import { TestPaymentBadge } from "@/components/subscriptions/cells";
import { ListPage } from "@/components/frame/list-page";
import { RecordLink } from "@/components/shell/record-link";
import { Badge } from "@/components/ui/badge";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import type { PaymentProvider, PaymentStatus } from "@/lib/api/types";
import { displayText, formatCount, formatDateTime } from "@/lib/format";
import { useListState } from "@/lib/hooks/list-state";
import { usePaymentTotals, usePayments } from "@/lib/hooks/subscriptions";
import {
  periodLabel,
  paymentAmount,
  paymentReference,
  playReportLabel,
} from "@/lib/payments";

const STATUS: Record<
  PaymentStatus,
  { label: string; tone: "success" | "warning" | "neutral" }
> = {
  PAID: { label: "Paid", tone: "success" },
  CREATED: { label: "Not completed", tone: "neutral" },
  FAILED: { label: "Failed", tone: "warning" },
  REFUNDED: { label: "Refunded", tone: "warning" },
};

export default function PaymentsPage() {
  const list = useListState();
  const [status, setStatus] = React.useState<"all" | PaymentStatus>("all");
  const [provider, setProvider] = React.useState<"all" | PaymentProvider>("all");
  const totals = usePaymentTotals();
  const t = totals.data;
  const query = usePayments({
    q: list.q,
    status: status === "all" ? undefined : status,
    provider: provider === "all" ? undefined : provider,
    page: list.page,
    limit: list.limit,
  });
  const rows = query.data?.items ?? [];

  return (
    <ListPage
      title="Payments"
      subtitle="Subscription payments made in the app, and plans given in the console"
      band={
        t ? (
          <MetricBand columns={4}>
            <MetricCard icon={CircleDollarSign} tone="success" label="Taken, last 30 days" value={rupeesWhole(t.paid.grossMinor)} hint={`${formatCount(t.paid.count)} payments`} />
            <MetricCard icon={RotateCcw} tone="warning" label="Refunded, last 30 days" value={rupeesWhole(t.refunded.amountMinor)} hint={`${formatCount(t.refunded.count)} payments`} />
            <MetricCard icon={Hourglass} tone="neutral" label="Checkouts left unfinished" value={formatCount(t.unfinished)} hint="Last 30 days" />
            <MetricCard icon={Users} tone="info" label="Holding a plan now" value={formatCount(t.now.cloud + t.now.lifetime)} hint={`${formatCount(t.now.cloud)} cloud · ${formatCount(t.now.lifetime)} one-time · ${formatCount(t.now.expiringIn7Days)} end within 7 days`} />
          </MetricBand>
        ) : undefined
      }
      search={{
        value: list.search,
        onChange: list.setSearch,
        placeholder: "Owner, business, email, ID…",
        label: "Search payments",
      }}
      filters={[
        {
          label: "Status",
          value: status,
          none: "all",
          onChange: list.refilter(setStatus),
          options: [
            { value: "all", label: "All" },
            { value: "PAID", label: "Paid" },
            { value: "CREATED", label: "Not completed" },
            { value: "FAILED", label: "Failed" },
            { value: "REFUNDED", label: "Refunded" },
          ],
        },
        {
          label: "Paid via",
          value: provider,
          none: "all",
          onChange: list.refilter(setProvider),
          options: [
            { value: "all", label: "All" },
            { value: "RAZORPAY", label: "Razorpay" },
            { value: "APPLE", label: "App Store" },
            { value: "GOOGLE_PLAY", label: "Google Play" },
            { value: "MANUAL", label: "Given by Eatinsta" },
          ],
        },
      ]}
      query={query}
      isEmpty={rows.length === 0}
      empty={
        list.q || status !== "all" || provider !== "all"
          ? { title: "No payments match" }
          : {
              title: "No payments yet",
              description: "Payments made in the app show here.",
            }
      }
      pagination={list.pagination(query.data?.total ?? 0)}
    >
      <Table>
        <THead>
          <tr>
            <TH>Date</TH>
            <TH>Owner</TH>
            <TH className="hidden md:table-cell">Business</TH>
            <TH>Plan</TH>
            <TH align="right">Amount</TH>
            <TH>Status</TH>
            <TH className="hidden lg:table-cell">Paid via</TH>
          </tr>
        </THead>
        <tbody>
          {rows.map((p) => {
            const st = STATUS[p.status];
            const play = playReportLabel(p);
            return (
              <TR key={p.id}>
                <TD className="whitespace-nowrap text-[12px] text-fg-muted">
                  <RecordLink href={`/payments/${p.id}`}>
                    {formatDateTime(p.paidAt ?? p.createdAt)}
                  </RecordLink>
                </TD>
                <TD className="max-w-60">
                  <RecordLink
                    href={`/users/${p.user.id}?tab=plan`}
                    className="block truncate font-semibold"
                  >
                    {displayText(p.user.name)}
                  </RecordLink>
                  <span className="block truncate text-[12px] text-fg-muted">
                    {displayText(p.user.email)}
                  </span>
                </TD>
                <TD className="hidden max-w-52 md:table-cell">
                  <BusinessRefCell business={p.business} tab="subscription" />
                </TD>
                <TD>
                  {displayText(p.planName)} · {periodLabel(p.period)}
                </TD>
                <TD align="right" className="tabular font-semibold">
                  {paymentAmount(p)}
                </TD>
                <TD>
                  <span className="flex flex-wrap gap-1">
                    <Badge tone={st.tone}>{st.label}</Badge>
                    {p.sandbox ? <TestPaymentBadge /> : null}
                  </span>
                  {play && (
                    <span
                      className="mt-1 block text-[12px] text-fg-muted"
                      title={play.detail}
                    >
                      <Badge tone={play.tone}>{play.label}</Badge>
                    </span>
                  )}
                </TD>
                <TD className="hidden font-mono text-xs text-fg-muted lg:table-cell">
                  {paymentReference(p)}
                </TD>
              </TR>
            );
          })}
        </tbody>
      </Table>
    </ListPage>
  );
}
