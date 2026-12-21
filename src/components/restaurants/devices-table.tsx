'use client';

/**
 * A store's phones with a sales token (M2a W1, D4 SyncDevice): status, the
 * server's mark, rows received, scrubbed and parked, the last hello and push
 * (server time), the phone's clock and app version, and its install.
 *
 * Row actions are the admin's one pattern (RowMenu, as the keys list): "Open
 * install", and "Revoke" for an active or replaced phone [F8]. Revoking asks
 * first (ConfirmDialog, danger); the server then stops the store's upload when
 * that phone was the uploader.
 */

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Ban, ExternalLink } from 'lucide-react';
import { versionText } from '@/components/installs/installs-table';
import { ClockBadge, DeviceStatusBadge, ScrubbedBadge } from '@/components/status/badges';
import { ConfirmDialog } from '@/components/ui/confirm';
import { RowMenu, RowMenuItem, RowMenuSeparator } from '@/components/ui/menu';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { clockOffText, relativeTime, skewText } from '@/lib/format';
import { useRevokeDevice } from '@/lib/hooks/restaurants';
import type { RestaurantDevice } from '@/lib/api/types';

export const REVOKE_QUESTION =
  "Revoke this phone's sales token? It sends nothing more until its owner sets it up again from the app.";

/** Why a token was revoked, in a few words (D4's reasons). */
const REVOKED_WHY: Record<string, string> = {
  REVOKED_BY_ADMIN: 'by us',
  CONSENT_WITHDRAWN: 'consent withdrawn',
  ERASED_BY_ADMIN: 'install erased',
  OWNER_CHANGED: 'owner changed',
  REPLACED_EXPIRED: 'replaced, grace over',
};

/** The short form of a phone's sync device ID, as the page names it. */
export const phoneShort = (d: Pick<RestaurantDevice, 'deviceId'>) => d.deviceId.slice(0, 8);

export function DevicesTable({
  restaurantId,
  devices,
  uploaderId,
}: {
  restaurantId: string;
  devices: RestaurantDevice[];
  /** The uploader's syncDeviceId, if any. */
  uploaderId: string | null;
}) {
  const router = useRouter();
  const revoke = useRevokeDevice();
  const [revoking, setRevoking] = React.useState<RestaurantDevice | null>(null);

  return (
    <>
      <Table>
        <THead>
          <tr>
            <TH>Phone</TH>
            <TH>Status</TH>
            <TH align="right">Mark</TH>
            <TH align="right">Rows</TH>
            <TH>Scrubbed</TH>
            <TH align="right">Parked</TH>
            <TH>Last hello</TH>
            <TH>Last push</TH>
            <TH>Clock</TH>
            <TH className="hidden xl:table-cell">Version</TH>
            <TH className="w-12" align="right">
              <span className="sr-only">Actions</span>
            </TH>
          </tr>
        </THead>
        <tbody>
          {devices.map((d) => {
            const why = d.status === 'REVOKED' && d.revokedReason ? (REVOKED_WHY[d.revokedReason] ?? null) : null;
            return (
              <TR key={d.syncDeviceId}>
                <TD className="whitespace-nowrap">
                  <span className="inline-flex items-center gap-2">
                    <span className="font-mono text-sm text-fg" title={d.deviceId}>
                      {phoneShort(d)}
                    </span>
                    <Link href={`/installs/${d.installId}`} className="text-xs text-fg-muted hover:text-primary hover:underline">
                      Open device
                    </Link>
                  </span>
                  {d.syncDeviceId === uploaderId ? <span className="block text-xs text-fg-muted">Uploader</span> : null}
                </TD>
                <TD className="whitespace-nowrap">
                  <DeviceStatusBadge status={d.status} />
                  {why ? <span className="block text-xs text-fg-muted">{why}</span> : null}
                </TD>
                <TD align="right" className="tabular">
                  {d.receivedMark}
                </TD>
                <TD align="right" className="tabular">
                  {d.rowsReceived}
                </TD>
                <TD className="whitespace-nowrap">
                  {d.rowsScrubbed > 0 ? <ScrubbedBadge count={d.rowsScrubbed} /> : <span className="tabular text-fg-muted">0</span>}
                </TD>
                <TD align="right" className="tabular">
                  {d.rowsParked}
                </TD>
                <TD className="whitespace-nowrap text-fg-muted">{relativeTime(d.lastHelloAt)}</TD>
                <TD className="whitespace-nowrap text-fg-muted">{relativeTime(d.lastPushAt)}</TD>
                <TD className="whitespace-nowrap">
                  {clockOffText(d.clockSkewSeconds) ? (
                    <ClockBadge skewSeconds={d.clockSkewSeconds} />
                  ) : (
                    <span className="text-fg-muted">{skewText(d.clockSkewSeconds)}</span>
                  )}
                </TD>
                <TD className="hidden whitespace-nowrap tabular text-fg-muted xl:table-cell">{versionText(d)}</TD>
                <TD align="right">
                  <RowMenu label={`Actions for phone ${phoneShort(d)}`}>
                    <RowMenuItem onSelect={() => router.push(`/installs/${d.installId}`)}>
                      <ExternalLink className="size-4" /> Open device
                    </RowMenuItem>
                    {d.status !== 'REVOKED' ? (
                      <>
                        <RowMenuSeparator />
                        <RowMenuItem danger onSelect={() => setRevoking(d)}>
                          <Ban className="size-4" /> Revoke
                        </RowMenuItem>
                      </>
                    ) : null}
                  </RowMenu>
                </TD>
              </TR>
            );
          })}
        </tbody>
      </Table>

      <ConfirmDialog
        open={revoking !== null}
        onOpenChange={(o) => {
          if (!o) setRevoking(null);
        }}
        title={revoking ? `Revoke phone ${phoneShort(revoking)}?` : 'Revoke this phone?'}
        description={REVOKE_QUESTION}
        confirmLabel="Revoke"
        tone="danger"
        loading={revoke.isPending}
        onConfirm={() => {
          if (!revoking) return;
          revoke.mutate(
            { restaurantId, syncDeviceId: revoking.syncDeviceId },
            { onSuccess: () => setRevoking(null) },
          );
        }}
      />
    </>
  );
}
