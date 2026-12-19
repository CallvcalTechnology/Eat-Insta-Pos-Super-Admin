"use client";

// Activity events as a table: the Events page, a user's Activity in the app tab and a payment's
// history all use it (pos-backend events.service.ts).

import { RecordLink } from "@/components/shell/record-link";
import { Badge } from "@/components/ui/badge";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { rupees } from "@/lib/analytics/format";
import type { ActivityEvent, EventSource } from "@/lib/api/types";
import { displayText, formatDateTime } from "@/lib/format";

const SOURCE: Record<EventSource, { label: string; tone: "info" | "neutral" | "warning" }> = {
  SERVER: { label: "Server", tone: "neutral" },
  APP: { label: "App", tone: "info" },
  ADMIN: { label: "Admin", tone: "warning" },
};

/** Props that read better in words. Everything else shows as key: value. */
function propsText(e: ActivityEvent): string {
  const p = e.props;
  const parts: string[] = [];
  if (typeof p.planName === "string") parts.push(p.planName);
  if (typeof p.period === "string") parts.push(String(p.period).toLowerCase());
  if (typeof p.amountMinor === "number") parts.push(rupees(p.amountMinor));
  if (typeof p.refundedMinor === "number") parts.push(`refunded ${rupees(p.refundedMinor)}`);
  if (typeof p.refundMinor === "number") parts.push(`refund ${rupees(p.refundMinor)}`);
  const shown = new Set(["planName", "period", "amountMinor", "refundedMinor", "refundMinor", "planId", "currency"]);
  for (const [k, v] of Object.entries(p)) {
    if (shown.has(k) || v === null || v === "") continue;
    parts.push(`${k}: ${String(v)}`);
  }
  return parts.join(" · ");
}

export function EventTable({
  items,
  showUser = true,
}: {
  items: ActivityEvent[];
  /** Left out on one user's own page. */
  showUser?: boolean;
}) {
  return (
    <Table>
      <THead>
        <tr>
          <TH>When</TH>
          <TH>What</TH>
          {showUser ? <TH>Who</TH> : null}
          <TH>Details</TH>
          <TH className="hidden lg:table-cell">From</TH>
        </tr>
      </THead>
      <tbody>
        {items.map((e) => {
          const src = SOURCE[e.source];
          return (
            <TR key={e.id}>
              <TD className="whitespace-nowrap text-[12px] text-fg-muted" title={e.occurredAt ? `On the phone: ${formatDateTime(e.occurredAt)}` : undefined}>
                {formatDateTime(e.occurredAt ?? e.at)}
              </TD>
              <TD>
                <span className="font-semibold">{e.label}</span>
                <span className="block font-mono text-[11px] text-fg-subtle">{e.name}</span>
              </TD>
              {showUser ? (
                <TD className="max-w-56">
                  {e.user ? (
                    <>
                      <RecordLink href={`/users/${e.user.id}?tab=events`} className="block truncate font-semibold">
                        {displayText(e.user.name)}
                      </RecordLink>
                      <span className="block truncate text-[12px] text-fg-muted">{displayText(e.user.email)}</span>
                    </>
                  ) : e.installId ? (
                    <RecordLink href={`/installs/${e.installId}`} className="text-[12px]">
                      {e.storeName ? displayText(e.storeName) : "Phone not verified yet"}
                    </RecordLink>
                  ) : (
                    "—"
                  )}
                </TD>
              ) : null}
              <TD className="max-w-96 text-[12px]">
                <span className="line-clamp-2">{propsText(e) || "—"}</span>
                {e.paymentId ? (
                  <RecordLink href={`/payments/${e.paymentId}`} className="text-[12px]">
                    Payment
                  </RecordLink>
                ) : null}
              </TD>
              <TD className="hidden whitespace-nowrap text-[12px] text-fg-muted lg:table-cell">
                <Badge tone={src.tone}>{src.label}</Badge>{" "}
                {e.source === "ADMIN"
                  ? displayText(e.actorName)
                  : [e.platform, e.appVersion].filter(Boolean).join(" ")}
              </TD>
            </TR>
          );
        })}
      </tbody>
    </Table>
  );
}
