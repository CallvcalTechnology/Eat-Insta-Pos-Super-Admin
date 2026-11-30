'use client';

/**
 * The stores table (M2a W1): pos-business's Table pieces, edge to edge inside
 * the list's card, built like the installs table so a store row reads like an
 * install row.
 *
 * A row opens the store's page; the store's name is also a real link (for the
 * keyboard and for opening in a new tab). An erased store's name is a dash,
 * never an empty cell. Every name a phone or a person sent goes through
 * `displayText`.
 */

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ClockBadge, FiguresBadge, UploadStatusBadge } from '@/components/status/badges';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { billsAndNet, displayText, formatPhone, relativeTime } from '@/lib/format';
import type { RestaurantSummary } from '@/lib/api/types';

/** The name a store goes by: its own, else "Store" and the start of its ID (an erased store has no name). */
export function storeName(r: Pick<RestaurantSummary, 'id' | 'name'>): string {
  return r.name.trim() ? displayText(r.name) : `Store ${r.id.slice(0, 8)}`;
}

/** The owner's phone, else their email: the second line under the owner's name. */
export function ownerContact(o: RestaurantSummary['owner']): string | null {
  if (o.phone) return formatPhone(o.phone);
  if (o.email) return displayText(o.email);
  return null;
}

export function RestaurantsTable({ restaurants }: { restaurants: RestaurantSummary[] }) {
  const router = useRouter();
  return (
    <Table>
      <THead>
        <tr>
          <TH>Store</TH>
          <TH>Owner</TH>
          <TH className="hidden lg:table-cell">Workspace</TH>
          <TH>Upload</TH>
          <TH>Last upload</TH>
          <TH className="hidden md:table-cell">Last 30 days</TH>
          <TH>Figures</TH>
        </tr>
      </THead>
      <tbody>
        {restaurants.map((r) => {
          const contact = ownerContact(r.owner);
          return (
            <TR
              key={r.id}
              className="cursor-pointer"
              onClick={(e) => {
                // A click on a link inside the row follows that link.
                if ((e.target as HTMLElement).closest('a')) return;
                router.push(`/restaurants/${r.id}`);
              }}
            >
              <TD className="max-w-60">
                {r.name.trim() ? (
                  <Link
                    href={`/restaurants/${r.id}`}
                    className="block truncate text-sm font-medium text-fg hover:text-primary hover:underline"
                  >
                    {displayText(r.name)}
                  </Link>
                ) : (
                  <Link href={`/restaurants/${r.id}`} aria-label={storeName(r)} className="text-fg-muted hover:text-primary">
                    —
                  </Link>
                )}
              </TD>
              <TD className="whitespace-nowrap">
                <span className="block">{displayText(r.owner.name)}</span>
                {contact ? <div className="text-xs text-fg-muted">{contact}</div> : null}
              </TD>
              <TD className="hidden max-w-56 lg:table-cell">
                <span className="block truncate">{displayText(r.tenant.name)}</span>
              </TD>
              <TD>
                <UploadStatusBadge store={r} />
              </TD>
              <TD className="whitespace-nowrap">
                <span className="inline-flex flex-wrap items-center gap-2">
                  <span className="text-fg-muted">{relativeTime(r.uploader?.lastPushAt)}</span>
                  <ClockBadge skewSeconds={r.uploader?.clockSkewSeconds} />
                </span>
              </TD>
              <TD className="hidden whitespace-nowrap tabular text-fg-muted md:table-cell">
                {billsAndNet(r.last30.bills, r.last30.netMinor)}
              </TD>
              <TD>
                <FiguresBadge figures={r.figures} />
              </TD>
            </TR>
          );
        })}
      </tbody>
    </Table>
  );
}
