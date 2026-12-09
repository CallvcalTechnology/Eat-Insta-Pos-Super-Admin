"use client";

// Payouts: money paid to influencers for their commission, newest first.

import * as React from "react";
import { Wallet } from "lucide-react";
import { ExportButton } from "@/components/admin/export-button";
import { ListPage } from "@/components/frame/list-page";
import { PayoutDialog } from "@/components/marketing/payout-dialog";
import { PayoutsTable } from "@/components/marketing/payouts-table";
import { Button } from "@/components/ui/button";
import { platformApi } from "@/lib/api/endpoints";
import type { PayoutQuery } from "@/lib/api/types";
import { useListState } from "@/lib/hooks/list-state";
import { usePayouts } from "@/lib/hooks/marketing";

export default function PayoutsPage() {
  const list = useListState();
  const [status, setStatus] = React.useState<"all" | "PAID" | "CANCELLED">("all");
  const [paying, setPaying] = React.useState(false);
  const filters: PayoutQuery = { q: list.q, status: status === "all" ? undefined : status };
  const query = usePayouts({ ...filters, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPage
        title="Payouts"
        subtitle="Commission paid to influencers"
        search={{ value: list.search, onChange: list.setSearch, placeholder: "Search influencer, UTR or invoice…", label: "Search payouts" }}
        filters={[
          {
            label: "Status",
            value: status,
            none: "all",
            onChange: list.refilter(setStatus),
            options: [
              { value: "all", label: "All" },
              { value: "PAID", label: "Paid" },
              { value: "CANCELLED", label: "Cancelled" },
            ],
          },
        ]}
        actions={
          <>
            <Button variant="primary" onClick={() => setPaying(true)}>
              <Wallet /> Record payout
            </Button>
            <ExportButton
              name="influencer-payouts.csv"
              limit={200}
              load={(limit) => platformApi.marketing.payouts.list({ ...filters, limit })}
              toRow={(p) => ({
                "Paid on": p.paidOn,
                Influencer: p.influencer.name,
                Sales: p.saleCount,
                "Commission (₹)": p.commissionMinor / 100,
                "GST (₹)": p.gstMinor / 100,
                "TDS (₹)": p.tdsMinor / 100,
                "Paid (₹)": p.paidMinor / 100,
                Method: p.method,
                Reference: p.reference,
                Invoice: p.invoiceNo,
                Status: p.cancelledAt ? "Cancelled" : "Paid",
              })}
            />
          </>
        }
        query={query}
        isEmpty={rows.length === 0}
        empty={
          list.q || status !== "all"
            ? { title: "No payouts match" }
            : { title: "No payouts yet", description: "Commission becomes payable once its refund window ends. Record each transfer here." }
        }
        pagination={list.pagination(query.data?.total ?? 0)}
      >
        <PayoutsTable rows={rows} showInfluencer />
      </ListPage>
      {paying ? <PayoutDialog onClose={() => setPaying(false)} /> : null}
    </>
  );
}
