"use client";

// Payments (EATINSTA_O3 §6.6): every subscription payment made in the app, newest first, searched,
// filtered and paged on the server. Refunds are made in Razorpay's dashboard. A Razorpay sale picked
// on Google Play's billing choice screen also shows whether Google Play has been told of it.

import * as React from "react";
import { ListPage } from "@/components/frame/list-page";
import { RecordLink } from "@/components/shell/record-link";
import { Badge } from "@/components/ui/badge";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import type { PaymentStatus } from "@/lib/api/types";
import { displayText, formatDateTime } from "@/lib/format";
import { useListState } from "@/lib/hooks/list-state";
import { usePayments } from "@/lib/hooks/subscriptions";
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
  const query = usePayments({
    q: list.q,
    status: status === "all" ? undefined : status,
    page: list.page,
    limit: list.limit,
  });
  const rows = query.data?.items ?? [];

  return (
    <ListPage
      title="Payments"
      subtitle="Subscription payments made in the app"
      search={{
        value: list.search,
        onChange: list.setSearch,
        placeholder: "Search owner, email, Razorpay or store id…",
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
      ]}
      query={query}
      isEmpty={rows.length === 0}
      empty={
        list.q || status !== "all"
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
                  {formatDateTime(p.paidAt ?? p.createdAt)}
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
                <TD>
                  {displayText(p.planName)} · {periodLabel(p.period)}
                </TD>
                <TD align="right" className="tabular font-semibold">
                  {paymentAmount(p)}
                </TD>
                <TD>
                  <Badge tone={st.tone}>{st.label}</Badge>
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
