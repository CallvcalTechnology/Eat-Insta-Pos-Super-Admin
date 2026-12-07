'use client';

/**
 * The offline stores table: the stores table's pieces and layout, one row per
 * store the Eatinsta IQ app reported. A row opens the store's page; the name is
 * also a real link (for the keyboard and for a new tab). Every name a phone or
 * a person sent goes through `displayText`.
 */

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { storeName } from '@/components/restaurants/restaurants-table';
import { KeyStatusBadge, SalesUploadBadge, VerificationBadge } from '@/components/status/badges';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { displayText, formatCount, formatPhone, relativeTime } from '@/lib/format';
import type { OfflineStoreSummary } from '@/lib/api/types';

export function OfflineStoresTable({ stores }: { stores: OfflineStoreSummary[] }) {
  const router = useRouter();
  return (
    <Table>
      <THead>
        <tr>
          <TH>Store</TH>
          <TH>Owner</TH>
          <TH className="hidden lg:table-cell">Key</TH>
          <TH align="right" className="hidden md:table-cell">
            Phones
          </TH>
          <TH>Sales upload</TH>
          <TH>Last seen</TH>
        </tr>
      </THead>
      <tbody>
        {stores.map((s) => (
          <TR
            key={s.id}
            className="cursor-pointer"
            onClick={(e) => {
              // A click on a link inside the row follows that link.
              if ((e.target as HTMLElement).closest('a')) return;
              router.push(`/stores/${s.id}`);
            }}
          >
            <TD className="max-w-60">
              <Link
                href={`/stores/${s.id}`}
                className="block truncate text-sm font-medium text-fg hover:text-primary hover:underline"
              >
                {storeName(s)}
              </Link>
              {s.contactPhone ? <div className="text-xs text-fg-muted">{formatPhone(s.contactPhone)}</div> : null}
            </TD>
            <TD className="max-w-56">
              {s.owner ? (
                <>
                  <Link href={`/users/${s.owner.id}`} className="block truncate hover:text-primary hover:underline">
                    {displayText(s.owner.name)}
                  </Link>
                  {s.owner.email ? <div className="truncate text-xs text-fg-muted">{displayText(s.owner.email)}</div> : null}
                </>
              ) : (
                <VerificationBadge verification="NONE" />
              )}
            </TD>
            <TD className="hidden whitespace-nowrap lg:table-cell">
              <span className="inline-flex items-center gap-2">
                <span className="font-mono text-xs">{s.key.shortName}</span>
                {s.key.status === 'REVOKED' ? <KeyStatusBadge status={s.key.status} /> : null}
              </span>
            </TD>
            <TD align="right" className="tabular hidden md:table-cell">
              {formatCount(s.phones)}
            </TD>
            <TD>
              <SalesUploadBadge online={s.online} />
            </TD>
            <TD className="whitespace-nowrap text-fg-muted">{relativeTime(s.lastSeenAt)}</TD>
          </TR>
        ))}
      </tbody>
    </Table>
  );
}
