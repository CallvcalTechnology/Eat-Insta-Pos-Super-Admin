'use client';

// Every device that checked in with an app business. A device's own page says the rest, and holds "Erase
// personal data".

import { SectionCard } from '@/components/frame/detail-page';
import { GeoCredit, IpPlaceText } from '@/components/geo/ip-place';
import { DeviceCell } from '@/components/installs/device';
import { versionText } from '@/components/installs/installs-table';
import { VerificationBadge } from '@/components/status/badges';
import { EmptyState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import type { BusinessDevice } from '@/lib/api/types';
import { displayText, formatDate, relativeTime } from '@/lib/format';

export function DevicesTab({ devices, total }: { devices: BusinessDevice[]; total: number }) {
  return (
    <SectionCard title="Devices" flush>
      {devices.length === 0 ? (
        <EmptyState title="No devices" description="Its phones were erased or withdrew consent. Its sales and details stay." />
      ) : (
        <>
          <Table>
            <THead>
              <tr>
                <TH>Device</TH>
                <TH>Verified</TH>
                <TH className="hidden md:table-cell">App</TH>
                <TH className="hidden md:table-cell">App version</TH>
                <TH className="hidden lg:table-cell">Activation key</TH>
                <TH className="hidden lg:table-cell">First seen</TH>
                <TH className="hidden lg:table-cell">
                  Last seen from <GeoCredit compact />
                </TH>
                <TH>Last seen</TH>
              </tr>
            </THead>
            <tbody>
              {devices.map((d) => (
                <TR key={d.id}>
                  <TD className="max-w-64">
                    <DeviceCell device={d} />
                  </TD>
                  <TD>
                    <VerificationBadge verification={d.verification} />
                  </TD>
                  <TD className="hidden whitespace-nowrap md:table-cell">{displayText(d.clientApp)}</TD>
                  <TD className="hidden whitespace-nowrap tabular text-fg-muted md:table-cell">{versionText(d)}</TD>
                  <TD className="hidden font-mono text-xs lg:table-cell">{d.keyShortName}</TD>
                  <TD className="hidden whitespace-nowrap text-fg-muted lg:table-cell">{formatDate(d.firstCheckInAt)}</TD>
                  <TD className="hidden text-fg-muted lg:table-cell">
                    <IpPlaceText place={d.place} showIp={false} />
                  </TD>
                  <TD className="whitespace-nowrap text-fg-muted">{relativeTime(d.lastCheckInAt)}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
          {total > devices.length ? (
            <p className="border-t border-border px-5 py-3 text-xs text-fg-muted">
              The {devices.length} latest of {total} devices.
            </p>
          ) : null}
        </>
      )}
    </SectionCard>
  );
}
