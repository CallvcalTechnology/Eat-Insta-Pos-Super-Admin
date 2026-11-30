'use client';

/**
 * The installs table: the installs list and a key's page both render this, so
 * an install reads the same wherever it appears. pos-business's Table pieces,
 * edge to edge inside the card that holds it.
 *
 * A row opens the install's page; the restaurant name is also a real link (for
 * the keyboard and for opening in a new tab), and the key's short name links
 * to the key. An erased value is a dash, never an empty cell.
 */

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CountsCell } from '@/components/installs/counts-cell';
import {
  ClockBadge,
  ErasedBadge,
  KeyStatusBadge,
  VerificationBadge,
  WithdrawnBadge,
} from '@/components/status/badges';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { displayText, formatPhone, relativeTime } from '@/lib/format';
import type { InstallSummary } from '@/lib/api/types';

/** "1.0.0 (1)", or a dash once erased or never sent. */
export function versionText(i: Pick<InstallSummary, 'appVersion' | 'appBuild'>): string {
  if (!i.appVersion) return '—';
  return i.appBuild === null || i.appBuild === undefined ? i.appVersion : `${i.appVersion} (${i.appBuild})`;
}

/** "Android 15" / "iOS 18", or null. */
export function osText(i: Pick<InstallSummary, 'platform' | 'osVersion'>): string | null {
  if (!i.osVersion) return null;
  return `${i.platform === 'IOS' ? 'iOS' : 'Android'} ${displayText(i.osVersion)}`;
}

/** The name an install goes by: its restaurant, else the start of its install ID. */
export function installName(i: Pick<InstallSummary, 'restaurantName' | 'appInstallId'>): string {
  return i.restaurantName ? displayText(i.restaurantName) : `Install ${i.appInstallId.slice(0, 8)}`;
}

export function InstallsTable({ installs }: { installs: InstallSummary[] }) {
  const router = useRouter();
  return (
    <Table>
      <THead>
        <tr>
          <TH>Restaurant</TH>
          <TH>Owner</TH>
          <TH>Verified</TH>
          <TH>Key</TH>
          <TH className="hidden xl:table-cell">Version</TH>
          <TH className="hidden lg:table-cell">Phone</TH>
          <TH>Last check-in</TH>
          <TH className="hidden md:table-cell">Counts</TH>
        </tr>
      </THead>
      <tbody>
        {installs.map((i) => {
          const os = osText(i);
          return (
            <TR
              key={i.id}
              className="cursor-pointer"
              onClick={(e) => {
                // A click on a link inside the row follows that link.
                if ((e.target as HTMLElement).closest('a')) return;
                router.push(`/installs/${i.id}`);
              }}
            >
              <TD className="max-w-60">
                {i.restaurantName ? (
                  <Link
                    href={`/installs/${i.id}`}
                    className="block truncate text-sm font-medium text-fg hover:text-primary hover:underline"
                  >
                    {displayText(i.restaurantName)}
                  </Link>
                ) : (
                  <Link href={`/installs/${i.id}`} aria-label={installName(i)} className="text-fg-muted hover:text-primary">
                    —
                  </Link>
                )}
                {i.consentWithdrawnAt || i.erasedByAdminAt ? (
                  <span className="mt-1 flex flex-wrap gap-1">
                    <WithdrawnBadge at={i.consentWithdrawnAt} />
                    <ErasedBadge at={i.erasedByAdminAt} />
                  </span>
                ) : null}
              </TD>
              <TD className="whitespace-nowrap">
                <span className="block">{formatPhone(i.ownerPhone)}</span>
                {i.verifiedEmail || i.verifiedPhone ? (
                  <div className="text-xs text-fg-muted">{i.verifiedEmail ? displayText(i.verifiedEmail) : formatPhone(i.verifiedPhone)}</div>
                ) : null}
              </TD>
              <TD>
                <VerificationBadge verification={i.verification} />
              </TD>
              <TD className="whitespace-nowrap">
                <span className="inline-flex items-center gap-2">
                  <Link
                    href={`/keys/${i.key.id}`}
                    className="font-mono text-sm text-fg hover:text-primary hover:underline"
                  >
                    {i.key.shortName}
                  </Link>
                  {i.key.status === 'REVOKED' ? <KeyStatusBadge status="REVOKED" /> : null}
                </span>
              </TD>
              <TD className="hidden whitespace-nowrap tabular text-fg-muted xl:table-cell">{versionText(i)}</TD>
              <TD className="hidden lg:table-cell">
                {i.deviceModel || os ? (
                  <>
                    <span className="block whitespace-nowrap">{displayText(i.deviceModel)}</span>
                    {os ? <span className="block text-xs text-fg-muted">{os}</span> : null}
                  </>
                ) : (
                  <span className="text-fg-muted">—</span>
                )}
              </TD>
              <TD className="whitespace-nowrap">
                <span className="inline-flex flex-wrap items-center gap-2">
                  <span className="text-fg-muted">{relativeTime(i.lastCheckInAt)}</span>
                  <ClockBadge skewSeconds={i.clockSkewSeconds} />
                </span>
              </TD>
              <TD className="hidden md:table-cell">
                <CountsCell counts={i.counts} />
              </TD>
            </TR>
          );
        })}
      </tbody>
    </Table>
  );
}
