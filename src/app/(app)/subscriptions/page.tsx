"use client";

// Accounts with a plan (pos-backend D62): every account that paid for, or was given, a plan, with
// what it holds now. One opens on the user's Subscription tab, where it is managed.

import * as React from "react";
import { ListPage } from "@/components/frame/list-page";
import { RecordLink } from "@/components/shell/record-link";
import { TierBadge } from "@/components/subscriptions/cells";
import { Badge } from "@/components/ui/badge";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { plural, rupees } from "@/lib/analytics/format";
import type { SubscriptionRow, SubscriptionStatusFilter } from "@/lib/api/types";
import { displayText, formatCount, formatDate, relativeTime } from "@/lib/format";
import { useListState } from "@/lib/hooks/list-state";
import { useSubscriptions } from "@/lib/hooks/subscriptions";

/** Billed by hand, an account is allowed everything: nothing to count. */
function covered(s: SubscriptionRow): string | null {
  if (s.user.billing === "MANUAL") return null;
  return s.businesses === 0 ? "No business yet" : `${formatCount(s.coveredBusinesses)} of ${plural(s.businesses, "business", "businesses")}`;
}

export default function SubscriptionsPage() {
  const list = useListState();
  const [status, setStatus] = React.useState<"all" | SubscriptionStatusFilter>("all");
  const query = useSubscriptions({
    q: list.q,
    status: status === "all" ? undefined : status,
    page: list.page,
    limit: list.limit,
  });
  const rows = query.data?.items ?? [];
  const [now] = React.useState(() => Date.now());
  const soon = now + 7 * 86_400_000;

  return (
    <ListPage
      title="Accounts with plans"
      subtitle="Everyone who paid for, or was given, a plan"
      search={{ value: list.search, onChange: list.setSearch, placeholder: "Search name or email…", label: "Search accounts" }}
      filters={[
        {
          label: "Holds",
          value: status,
          none: "all",
          onChange: list.refilter(setStatus),
          options: [
            { value: "all", label: "All" },
            { value: "CLOUD", label: "Monthly / yearly now" },
            { value: "EXPIRING", label: "Ending within 7 days" },
            { value: "LIFETIME", label: "One-time plan" },
            { value: "LAPSED", label: "Nothing now" },
          ],
        },
      ]}
      query={query}
      isEmpty={rows.length === 0}
      empty={
        list.q || status !== "all"
          ? { title: "No accounts match" }
          : { title: "No plans yet", description: "Accounts show here once they pay, or you give them a plan." }
      }
      pagination={list.pagination(query.data?.total ?? 0)}
    >
      <Table>
        <THead>
          <tr>
            <TH>Owner</TH>
            <TH>Now</TH>
            <TH>Monthly / yearly until</TH>
            <TH className="hidden md:table-cell">Latest plan</TH>
            <TH align="right">Paid in all</TH>
            <TH className="hidden lg:table-cell">Last paid</TH>
          </tr>
        </THead>
        <tbody>
          {rows.map((s) => {
            const ending = s.cloudUntil && new Date(s.cloudUntil).getTime() > now && new Date(s.cloudUntil).getTime() <= soon;
            return (
              <TR key={s.user.id}>
                <TD className="max-w-60">
                  <RecordLink href={`/users/${s.user.id}?tab=plan`} className="block truncate font-semibold">
                    {displayText(s.user.name)}
                  </RecordLink>
                  <span className="block truncate text-[12px] text-fg-muted">{displayText(s.user.email)}</span>
                </TD>
                <TD>
                  <TierBadge tier={s.tier} />
                  {s.lifetime && s.tier === "CLOUD" ? <span className="block text-[12px] text-fg-muted">and one-time</span> : null}
                  {covered(s) ? <span className="block text-[12px] text-fg-muted">{covered(s)}</span> : null}
                  {s.user.billing === "MANUAL" ? <Badge tone="info">Manual billing</Badge> : null}
                </TD>
                <TD className="whitespace-nowrap text-[12px]">
                  {s.cloudUntil ? formatDate(s.cloudUntil) : "—"}
                  {ending ? <Badge tone="warning" className="ml-1.5">Ends soon</Badge> : null}
                </TD>
                <TD className="hidden md:table-cell">{displayText(s.latestPlan)}</TD>
                <TD align="right" className="tabular">
                  <span className="font-semibold">{rupees(s.paidMinor - s.refundedMinor)}</span>
                  <span className="block text-[12px] text-fg-muted">
                    {formatCount(s.payments)} payments{s.refundedMinor > 0 ? ` · ${rupees(s.refundedMinor)} refunded` : ""}
                  </span>
                </TD>
                <TD className="hidden whitespace-nowrap text-[12px] text-fg-muted lg:table-cell">{s.lastPaidAt ? relativeTime(s.lastPaidAt) : "—"}</TD>
              </TR>
            );
          })}
        </tbody>
      </Table>
    </ListPage>
  );
}
