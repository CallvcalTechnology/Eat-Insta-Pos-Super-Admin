// A device as the tables name it, and what it said about itself on its own page.

import { Facts, SectionCard } from '@/components/frame/detail-page';
import { GeoCredit, IpPlaceText } from '@/components/geo/ip-place';
import { RecordLink } from '@/components/shell/record-link';
import { EmptyState } from '@/components/ui/states';
import type { InstallDetail, InstallSummary } from '@/lib/api/types';
import { deviceFacts, osText } from '@/lib/device';
import { displayText } from '@/lib/format';

/** Its model, linking to its page, with its system under it. */
export function DeviceCell({ device: d }: { device: Pick<InstallSummary, 'id' | 'deviceModel' | 'platform' | 'osVersion'> }) {
  return (
    <>
      <RecordLink href={`/installs/${d.id}`} className="block truncate font-semibold">
        {d.deviceModel ? displayText(d.deviceModel) : `Device ${d.id.slice(0, 8)}`}
      </RecordLink>
      <div className="text-xs text-fg-muted">{osText(d) ?? '—'}</div>
    </>
  );
}

export function DeviceDetailsCard({ install: i }: { install: InstallDetail }) {
  const said = i.device ? deviceFacts(i.device) : [];
  const from = i.place
    ? [
        {
          label: 'Last seen from',
          value: <IpPlaceText place={i.place} />,
          hint: (
            <>
              approximate, from the IP · <GeoCredit />
            </>
          ),
        },
      ]
    : [];
  return (
    <SectionCard title="Device details">
      {said.length + from.length === 0 ? (
        <EmptyState
          title="No device details"
          description="A device sends them once it has the new app and its owner has agreed to its new privacy notice."
        />
      ) : (
        <Facts rows={[...from, ...said]} />
      )}
    </SectionCard>
  );
}
