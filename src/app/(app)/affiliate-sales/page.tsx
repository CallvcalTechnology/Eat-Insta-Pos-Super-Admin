"use client";

// Sales & commission: every purchase made with an influencer's code and the commission it earned.
// The band totals commission by state for the search in use.

import * as React from "react";
import { CheckCircle2, Hourglass, Undo2, Wallet } from "lucide-react";
import { ExportButton } from "@/components/admin/export-button";
import { ListPage } from "@/components/frame/list-page";
import { MetricBand, MetricCard } from "@/components/frame/metric-card";
import { SalesTable } from "@/components/marketing/sales-table";
import { plural, rupees } from "@/lib/analytics/format";
import { platformApi } from "@/lib/api/endpoints";
import type { SaleQuery, SaleState } from "@/lib/api/types";
import { useListState } from "@/lib/hooks/list-state";
import { useAffiliateSales, useProgram } from "@/lib/hooks/marketing";
import { SALE_STATES } from "@/lib/marketing";

export default function AffiliateSalesPage() {
  const list = useListState();
  const [state, setState] = React.useState<"all" | SaleState>("all");
  const program = useProgram();
  const filters: SaleQuery = { q: list.q, status: state === "all" ? undefined : state };
  const query = useAffiliateSales({ ...filters, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];
  const t = query.data?.totals;
  const money = (s: SaleState) => (t ? rupees(t[s].commissionMinor) : "—");
  const count = (s: SaleState) => (t ? plural(t[s].count, "sale", "sales") : undefined);
  const hold = program.data ? `${program.data.holdDays}-day refund window` : undefined;

  return (
    <ListPage
      title="Sales & commission"
      subtitle="Purchases made with influencer codes, and what each earned"
      band={
        <MetricBand>
          <MetricCard icon={Hourglass} tone="neutral" label="On hold" value={money("ON_HOLD")} hint={[count("ON_HOLD"), hold].filter(Boolean).join(" · ")} />
          <MetricCard icon={Wallet} tone="warning" label="Payable now" value={money("PAYABLE")} hint={count("PAYABLE")} />
          <MetricCard icon={CheckCircle2} tone="success" label="Paid out" value={money("PAID")} hint={count("PAID")} />
          <MetricCard icon={Undo2} tone="danger" label="Cancelled" value={money("VOID")} hint={[count("VOID"), "refunded or not counted"].filter(Boolean).join(" · ")} />
        </MetricBand>
      }
      search={{ value: list.search, onChange: list.setSearch, placeholder: "Search code, influencer or buyer…", label: "Search sales" }}
      filters={[
        {
          label: "Commission",
          value: state,
          none: "all",
          onChange: list.refilter(setState),
          options: [{ value: "all", label: "All" }, ...SALE_STATES],
        },
      ]}
      actions={
        <ExportButton
          name="influencer-sales.csv"
          limit={200}
          load={(limit) => platformApi.marketing.sales.list({ ...filters, limit })}
          toRow={(s) => ({
            Date: s.createdAt,
            Influencer: s.influencer.name,
            Code: s.couponCode,
            Buyer: s.buyer.name,
            "Buyer email": s.buyer.email,
            Plan: s.planName,
            Period: s.period,
            "List price (₹)": s.listPriceMinor / 100,
            "Discount (₹)": s.discountMinor / 100,
            "Paid (₹)": s.paidMinor / 100,
            "Without GST (₹)": s.netMinor / 100,
            "Commission %": s.commissionPercent,
            "Commission (₹)": s.commissionMinor / 100,
            Status: SALE_STATES.find((x) => x.value === s.state)?.label,
            "Payable from": s.payableFrom,
          })}
        />
      }
      query={query}
      isEmpty={rows.length === 0}
      empty={
        list.q || state !== "all"
          ? { title: "No sales match" }
          : { title: "No sales with codes yet", description: "A purchase made in the app with an influencer's code shows here, with its commission." }
      }
      pagination={list.pagination(query.data?.total ?? 0)}
    >
      <SalesTable rows={rows} showInfluencer />
    </ListPage>
  );
}
