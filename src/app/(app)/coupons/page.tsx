"use client";

// Coupon codes: every influencer's codes, searched, filtered and paged on the server.

import * as React from "react";
import { ExportButton } from "@/components/admin/export-button";
import { ListPage } from "@/components/frame/list-page";
import { CouponTable } from "@/components/marketing/coupon-table";
import { platformApi } from "@/lib/api/endpoints";
import type { CouponKind, CouponQuery, CouponStatus } from "@/lib/api/types";
import { useListState } from "@/lib/hooks/list-state";
import { useCoupons } from "@/lib/hooks/marketing";
import { KIND_LABEL } from "@/lib/marketing";

export default function CouponsPage() {
  const list = useListState();
  const [kind, setKind] = React.useState<"all" | CouponKind>("all");
  const [status, setStatus] = React.useState<"all" | CouponStatus>("all");
  const filters: CouponQuery = {
    q: list.q,
    kind: kind === "all" ? undefined : kind,
    status: status === "all" ? undefined : status,
  };
  const query = useCoupons({ ...filters, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];

  return (
    <ListPage
      title="Coupon codes"
      subtitle="Each partner's launch and creator codes"
      search={{ value: list.search, onChange: list.setSearch, placeholder: "Search code or influencer…", label: "Search codes" }}
      filters={[
        {
          label: "Code",
          value: kind,
          none: "all",
          onChange: list.refilter(setKind),
          options: [
            { value: "all", label: "All" },
            { value: "FLASH", label: "Launch" },
            { value: "CREATOR", label: "Creator" },
          ],
        },
        {
          label: "Status",
          value: status,
          none: "all",
          onChange: list.refilter(setStatus),
          options: [
            { value: "all", label: "All" },
            { value: "LIVE", label: "Live" },
            { value: "SCHEDULED", label: "Scheduled" },
            { value: "WAITING", label: "Not live yet" },
            { value: "ENDED", label: "Ended" },
            { value: "PAUSED", label: "Paused" },
            { value: "RETIRED", label: "Replaced" },
          ],
        },
      ]}
      actions={
        <ExportButton
          name="coupon-codes.csv"
          limit={200}
          load={(limit) => platformApi.marketing.coupons.list({ ...filters, limit })}
          toRow={(c) => ({
            Code: c.code,
            Kind: KIND_LABEL[c.kind],
            Influencer: c.influencer.name,
            "Discount %": c.discountPercent,
            From: c.validFrom,
            To: c.validTo,
            Uses: c.uses,
            "Use limit": c.maxUses,
            "Revenue (₹)": c.revenueMinor / 100,
            Status: c.status,
          })}
        />
      }
      query={query}
      isEmpty={rows.length === 0}
      empty={
        list.q || kind !== "all" || status !== "all"
          ? { title: "No codes match" }
          : { title: "No codes yet", description: "Codes are made when an influencer is onboarded." }
      }
      pagination={list.pagination(query.data?.total ?? 0)}
    >
      <CouponTable rows={rows} showInfluencer />
    </ListPage>
  );
}
