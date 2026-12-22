"use client";

// Discount coupons (pos-backend D77): our own codes for the one-time payment, beside the influencer
// codes (Influencer marketing → Coupon codes). Searched, filtered and paged on the server, in the
// Coupon codes frame.

import * as React from "react";
import { Plus } from "lucide-react";
import { ExportButton } from "@/components/admin/export-button";
import { ListPage } from "@/components/frame/list-page";
import { DiscountCouponDialog } from "@/components/subscriptions/discount-coupon-dialog";
import { DiscountCouponTable } from "@/components/subscriptions/discount-coupon-table";
import { Button } from "@/components/ui/button";
import { platformApi } from "@/lib/api/endpoints";
import type { DiscountCoupon, DiscountCouponQuery, DiscountCouponStatus } from "@/lib/api/types";
import { DISCOUNT_COUPON_STATUSES } from "@/lib/discount-coupons";
import { useDiscountCoupons } from "@/lib/hooks/subscriptions";
import { useListState } from "@/lib/hooks/list-state";

export default function DiscountCouponsPage() {
  const list = useListState();
  const [status, setStatus] = React.useState<"all" | DiscountCouponStatus>("all");
  const [editing, setEditing] = React.useState<DiscountCoupon | "new" | null>(null);
  const filters: DiscountCouponQuery = { q: list.q, status: status === "all" ? undefined : status };
  const query = useDiscountCoupons({ ...filters, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPage
        title="Discount coupons"
        subtitle="Codes that take money off the one-time payment"
        search={{ value: list.search, onChange: list.setSearch, placeholder: "Search code or note…", label: "Search coupons" }}
        filters={[
          {
            label: "Status",
            value: status,
            none: "all",
            onChange: list.refilter(setStatus),
            options: [{ value: "all", label: "All" }, ...DISCOUNT_COUPON_STATUSES],
          },
        ]}
        actions={
          <>
            <ExportButton
              name="discount-coupons.csv"
              limit={200}
              load={(limit) => platformApi.discountCoupons.list({ ...filters, limit })}
              toRow={(c) => ({
                Code: c.code,
                Type: c.kind === "PERCENT" ? "Percent" : "Amount",
                "Discount %": c.percentOff,
                "Discount (₹)": c.amountOffMinor === null ? null : c.amountOffMinor / 100,
                From: c.validFrom,
                To: c.validTo,
                Uses: c.uses,
                "Use limit": c.maxUses,
                "Money taken (₹)": c.revenueMinor / 100,
                Status: c.status,
                Note: c.note,
              })}
            />
            <Button variant="primary" onClick={() => setEditing("new")}>
              <Plus /> Add coupon
            </Button>
          </>
        }
        query={query}
        isEmpty={rows.length === 0}
        empty={
          list.q || status !== "all"
            ? { title: "No coupons match" }
            : {
                title: "No coupons yet",
                description: "Add a code that takes money off the one-time payment.",
                action: (
                  <Button variant="primary" size="sm" onClick={() => setEditing("new")}>
                    <Plus /> Add coupon
                  </Button>
                ),
              }
        }
        pagination={list.pagination(query.data?.total ?? 0)}
        skeleton={{ cols: [4, 2, 4, 2, 2, 2, 1], rowHeight: 62 }}
      >
        <DiscountCouponTable rows={rows} onEdit={setEditing} />
      </ListPage>
      {editing ? <DiscountCouponDialog coupon={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}
