'use client';

// One install: everything the server holds for it, its counts and its latest
// check-ins. "Erase personal data" is the page's one action (on an emailed
// request): it erases what a withdrawal erases and marks the install, so the
// phone is told STOPPED until its owner agrees again.

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Eraser } from 'lucide-react';
import { DetailPage, Facts, SectionCard } from '@/components/frame/detail-page';
import { CountsCell, sortedCounts } from '@/components/installs/counts-cell';
import { DeviceDetailsCard } from '@/components/installs/device';
import { installName, versionText } from '@/components/installs/installs-table';
import {
  ClockBadge,
  ErasedBadge,
  KeyStatusBadge,
  VerificationBadge,
  WithdrawnBadge,
} from '@/components/status/badges';
import { RecordLink } from '@/components/shell/record-link';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { EmptyState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { businessName } from '@/lib/business';
import { osText } from '@/lib/device';
import { displayText, formatDateTime, formatPhone, skewText } from '@/lib/format';
import { useEraseInstall, useInstall } from '@/lib/hooks/installs';
import type { InstallDetail } from '@/lib/api/types';

export const ERASE_QUESTION =
  "Erase this device's business name, phone numbers, model and details, IP address, counts and history? The install and key IDs and the consent record stay, and the phone stops sending until its owner agrees again.";

const DEVICE_SAID = 'as the device said';

// `useParams` suspends under Cache Components (see the key page).
export default function InstallPage() {
  return (
    <React.Suspense fallback={<LoadingState label="Loading the install…" />}>
      <InstallView />
    </React.Suspense>
  );
}

function InstallView() {
  const { id } = useParams<{ id: string }>();
  const query = useInstall(id);
  const erase = useEraseInstall();
  const install = query.data;
  const [asking, setAsking] = React.useState(false);

  return (
    <DetailPage
      title={install ? installName(install) : 'Device'}
      subtitle={install ? `Key ${install.key.shortName}` : undefined}
      query={query}
      loadingLabel="Loading the install…"
      actions={
        install && !install.erasedByAdminAt ? (
          <Button variant="danger" onClick={() => setAsking(true)}>
            <Eraser /> Erase personal data
          </Button>
        ) : null
      }
    >
      {install ? (
        <>
          <InstallFacts install={install} />
          <DeviceDetailsCard install={install} />
          <SectionCard title="Counts" flush>
            {sortedCounts(install.counts).length === 0 ? (
              <EmptyState title="No counts" description="Nothing counted, or erased." />
            ) : (
              <Table>
                <THead>
                  <tr>
                    <TH>Name</TH>
                    <TH align="right">Value</TH>
                  </tr>
                </THead>
                <tbody>
                  {sortedCounts(install.counts).map(([name, value]) => (
                    <TR key={name}>
                      <TD className="font-mono text-xs">{name}</TD>
                      <TD align="right" className="tabular">
                        {value}
                      </TD>
                    </TR>
                  ))}
                </tbody>
              </Table>
            )}
          </SectionCard>
          <CheckIns install={install} />
          <ConfirmDialog
            open={asking}
            onOpenChange={setAsking}
            title="Erase personal data?"
            description={ERASE_QUESTION}
            confirmLabel="Erase personal data"
            tone="danger"
            loading={erase.isPending}
            onConfirm={() => erase.mutate(install.id, { onSuccess: () => setAsking(false) })}
          />
        </>
      ) : null}
    </DetailPage>
  );
}

function InstallFacts({ install: i }: { install: InstallDetail }) {
  const skew = i.clockSkewSeconds;
  return (
    <SectionCard title="This device">
      <Facts
        rows={[
          {
            label: 'State',
            value: (
              <span className="inline-flex flex-wrap gap-1.5">
                <VerificationBadge verification={i.verification} />
                <WithdrawnBadge at={i.consentWithdrawnAt} />
                <ErasedBadge at={i.erasedByAdminAt} />
                <ClockBadge skewSeconds={skew} />
              </span>
            ),
          },
          {
            label: 'Business',
            value: i.restaurantId ? (
              <RecordLink href={`/businesses/${i.restaurantId}`}>{businessName({ id: i.restaurantId, name: i.restaurantName })}</RecordLink>
            ) : (
              '—'
            ),
          },
          { label: "Owner's phone", value: formatPhone(i.ownerPhone), hint: i.ownerPhone ? 'as typed at sign-up' : undefined },
          { label: 'Verified phone', value: formatPhone(i.verifiedPhone) },
          { label: 'Verified email', value: displayText(i.verifiedEmail) },
          { label: 'Verified on', value: formatDateTime(i.verifiedAt) },
          {
            label: 'Key',
            value: (
              <span className="inline-flex items-center gap-2">
                <Link href={`/keys/${i.key.id}`} className="font-mono hover:text-primary hover:underline">
                  {i.key.shortName}
                </Link>
                <KeyStatusBadge status={i.key.status} deactivated={i.key.deactivated} />
              </span>
            ),
          },
          { label: 'App', value: i.clientApp ? displayText(i.clientApp) : '—', hint: 'The name the app sends with each request' },
          { label: 'App version', value: versionText(i) },
          { label: 'Device', value: [i.deviceModel ? displayText(i.deviceModel) : null, osText(i)].filter(Boolean).join(', ') || '—' },
          { label: 'First check-in', value: formatDateTime(i.firstCheckInAt) },
          { label: 'Last check-in', value: formatDateTime(i.lastCheckInAt) },
          { label: 'Check-ins', value: <span className="tabular">{i.checkInCount}</span> },
          { label: 'First seen', value: formatDateTime(i.reportedFirstSeenAt), hint: DEVICE_SAID },
          { label: 'Last used', value: formatDateTime(i.reportedLastUsedAt), hint: DEVICE_SAID },
          { label: 'Device clock', value: skewText(skew) },
          { label: 'Consent version', value: i.consentVersion ?? '—' },
          { label: 'Consent given', value: formatDateTime(i.reportedConsentedAt), hint: DEVICE_SAID },
          { label: 'Consent withdrawn', value: formatDateTime(i.consentWithdrawnAt) },
          { label: 'Erased on', value: formatDateTime(i.erasedByAdminAt), hint: i.erasedByAdminAt ? 'by us' : undefined },
          { label: 'Install ID', value: <span className="font-mono text-xs">{i.appInstallId}</span>, hint: 'made by the phone' },
          { label: 'Record ID', value: <span className="font-mono text-xs">{i.id}</span>, hint: 'ours' },
        ]}
      />
    </SectionCard>
  );
}

function CheckIns({ install }: { install: InstallDetail }) {
  // Newest first, whatever order they arrive in.
  const rows = [...install.checkIns].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt) || b.seq - a.seq);
  return (
    <SectionCard title="Check-ins" flush>
      {rows.length === 0 ? (
        <EmptyState title="No check-ins kept" description="History is kept 35 days, and an erase removes it." />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Received</TH>
              <TH align="right">Seq</TH>
              <TH>Version</TH>
              <TH>Last used (as the device said)</TH>
              <TH>Counts</TH>
            </tr>
          </THead>
          <tbody>
            {rows.map((c) => (
              <TR key={`${c.seq}-${c.receivedAt}`}>
                <TD className="whitespace-nowrap">{formatDateTime(c.receivedAt)}</TD>
                <TD align="right" className="tabular">
                  {c.seq}
                </TD>
                <TD className="tabular text-fg-muted">{c.appVersion ?? '—'}</TD>
                <TD className="whitespace-nowrap text-fg-muted">{formatDateTime(c.reportedLastUsedAt)}</TD>
                <TD>
                  <CountsCell counts={c.counts} />
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}
