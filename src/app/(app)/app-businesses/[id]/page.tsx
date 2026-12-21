'use client';

// One registered store: its Business Key, everything its phone sent, its owner,
// phones, cloud backups and PIN facts. Support can open an owner PIN reset here
// after checking who is calling: the phone offers it at its next sync, for 24
// hours, and closes it once used. Never a PIN, a PIN hash or a passphrase.

import * as React from 'react';
import { useParams } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { DetailPage, Facts, SectionCard } from '@/components/frame/detail-page';
import { GeoCredit, IpPlaceText } from '@/components/geo/ip-place';
import { RecordLink } from '@/components/shell/record-link';
import { VerificationBadge } from '@/components/status/badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Textarea } from '@/components/ui/input';
import { EmptyState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { displayText, formatCount, formatDateTime, formatPhone, relativeTime } from '@/lib/format';
import { useAppBusiness, useCancelPinReset, useOpenPinReset } from '@/lib/hooks/app-businesses';
import type { AppBusinessDetail, Verification } from '@/lib/api/types';

const sizeText = (bytes: number | null | undefined): string => {
  if (bytes == null) return '—';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function AppBusinessPage() {
  return (
    <React.Suspense fallback={<LoadingState label="Loading the store…" />}>
      <AppBusinessView />
    </React.Suspense>
  );
}

function AppBusinessView() {
  const { id } = useParams<{ id: string }>();
  const query = useAppBusiness(id);
  const store = query.data;
  const open = useOpenPinReset(id);
  const [asking, setAsking] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const openTicket = store?.pinResets.find((t) => t.open);

  return (
    <DetailPage
      title={store ? displayText(store.name) : 'Store'}
      subtitle={store ? `Business Key ${store.businessKey}` : undefined}
      query={query}
      loadingLabel="Loading the store…"
      actions={
        store && store.owner && !openTicket ? (
          <Button variant="secondary" onClick={() => setAsking(true)}>
            <KeyRound /> Open owner PIN reset
          </Button>
        ) : null
      }
    >
      {store ? (
        <>
          <StoreFacts store={store} />
          <PinFacts store={store} />
          <Backups store={store} />
          <Phones store={store} />
          <Counts store={store} />
          <ConfirmDialog
            open={asking}
            onOpenChange={setAsking}
            title="Open an owner PIN reset?"
            description={
              <div className="space-y-3">
                <p>
                  Only after you have checked that the caller is this store&apos;s owner. The phone offers
                  &ldquo;Use the reset from support&rdquo; on its sign-in screen after its next sync. It lasts 24
                  hours and closes once used.
                </p>
                <Textarea
                  placeholder="How you checked who is calling (kept in the audit log)"
                  value={reason}
                  maxLength={200}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
            }
            confirmLabel="Open PIN reset"
            loading={open.isPending}
            onConfirm={() =>
              open.mutate(reason.trim(), {
                onSuccess: () => {
                  setAsking(false);
                  setReason('');
                },
              })
            }
          />
        </>
      ) : null}
    </DetailPage>
  );
}

function StoreFacts({ store: s }: { store: AppBusinessDetail }) {
  const address = [s.addressLine, s.city, s.stateCode, s.pincode].filter(Boolean).join(', ');
  return (
    <SectionCard title="This store">
      <Facts
        rows={[
          { label: 'Business Key', value: <span className="font-mono">{s.businessKey}</span> },
          { label: 'Store name', value: displayText(s.name) },
          { label: 'Legal name', value: displayText(s.legalName) },
          { label: 'Type', value: displayText(s.category) },
          {
            label: 'Owner',
            value: s.owner ? (
              <RecordLink href={`/users/${s.owner.id}`}>{s.owner.email ?? s.owner.name}</RecordLink>
            ) : (
              <Badge tone="neutral">No verified owner yet</Badge>
            ),
          },
          { label: 'Contact number', value: formatPhone(s.phone) },
          { label: 'Email', value: displayText(s.email) },
          { label: 'Address', value: address || '—' },
          { label: 'GSTIN', value: <span className="font-mono">{displayText(s.gstin)}</span> },
          { label: 'GST registration', value: displayText(s.gstRegistration) },
          { label: 'FSSAI', value: displayText(s.fssaiNo) },
          { label: 'Time zone', value: displayText(s.timezone) },
          { label: 'Registered', value: formatDateTime(s.registeredAt) },
          {
            label: 'Registered from',
            value: <IpPlaceText place={s.registeredFrom} />,
            hint: s.registeredFrom ? (
              <>
                the phone’s IP, approximate · <GeoCredit />
              </>
            ) : (
              'not recorded'
            ),
          },
          { label: 'Last update from the phone', value: formatDateTime(s.updatedAt) },
          {
            label: 'Store ID',
            value: (
              <RecordLink href={`/stores/${s.id}`} className="font-mono text-xs">
                {s.id}
              </RecordLink>
            ),
            hint: 'made by the app',
          },
        ]}
      />
    </SectionCard>
  );
}

function PinFacts({ store: s }: { store: AppBusinessDetail }) {
  const cancel = useCancelPinReset(s.id);
  return (
    <SectionCard title="PINs">
      <Facts
        rows={[
          {
            label: 'Owner PIN',
            value: s.pin.ownerPinSet ? <Badge tone="success">Set</Badge> : <Badge tone="warning">Not set</Badge>,
            hint: 'never the PIN itself',
          },
          { label: 'Staff with a PIN', value: <span className="tabular">{s.pin.staffWithPin}</span> },
          { label: 'Locked out now', value: <span className="tabular">{s.pin.lockouts}</span> },
        ]}
      />
      {s.pinResets.length > 0 ? (
        <Table className="mt-4">
          <THead>
            <tr>
              <TH>PIN reset</TH>
              <TH>State</TH>
              <TH className="hidden md:table-cell">Reason</TH>
              <TH />
            </tr>
          </THead>
          <tbody>
            {s.pinResets.map((t) => (
              <TR key={t.id}>
                <TD className="whitespace-nowrap text-fg-muted">{formatDateTime(t.createdAt)}</TD>
                <TD>
                  {t.open ? (
                    <Badge tone="info">Open until {formatDateTime(t.expiresAt)}</Badge>
                  ) : t.usedAt ? (
                    <Badge tone="success">Used {relativeTime(t.usedAt)}</Badge>
                  ) : t.cancelledAt ? (
                    <Badge tone="neutral">Cancelled</Badge>
                  ) : (
                    <Badge tone="neutral">Expired</Badge>
                  )}
                </TD>
                <TD className="hidden max-w-72 truncate md:table-cell">{displayText(t.reason)}</TD>
                <TD align="right">
                  {t.open ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={cancel.isPending}
                      onClick={() => cancel.mutate(t.id)}
                    >
                      Cancel
                    </Button>
                  ) : null}
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      ) : null}
    </SectionCard>
  );
}

function Backups({ store: s }: { store: AppBusinessDetail }) {
  return (
    <SectionCard title="Cloud backups" flush>
      {s.backups.length === 0 ? (
        <EmptyState
          title="No cloud backup yet"
          description="The phone uploads an encrypted backup about once a day after its owner verifies."
        />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Made</TH>
              <TH align="right">Size</TH>
              <TH className="hidden md:table-cell" align="right">
                Schema
              </TH>
            </tr>
          </THead>
          <tbody>
            {s.backups.map((b) => (
              <TR key={b.id}>
                <TD className="whitespace-nowrap">{formatDateTime(b.createdAt)}</TD>
                <TD align="right" className="tabular">
                  {sizeText(b.bytes)}
                </TD>
                <TD align="right" className="hidden tabular text-fg-muted md:table-cell">
                  {b.schema}
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}

function Phones({ store: s }: { store: AppBusinessDetail }) {
  return (
    <SectionCard title="Phones" flush>
      {s.phones.length === 0 ? (
        <EmptyState title="No phones" description="No phone has checked in with this store yet." />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Phone</TH>
              <TH>Verified</TH>
              <TH className="hidden md:table-cell">App version</TH>
              <TH>Last check-in</TH>
            </tr>
          </THead>
          <tbody>
            {s.phones.map((p) => (
              <TR key={p.id}>
                <TD className="max-w-60">
                  <RecordLink href={`/installs/${p.id}`} className="block truncate font-medium">
                    {p.deviceModel ? displayText(p.deviceModel) : `Install ${p.id.slice(0, 8)}`}
                  </RecordLink>
                  <div className="text-xs text-fg-muted">
                    {[p.platform, p.osVersion].filter(Boolean).join(' ') || '—'}
                  </div>
                </TD>
                <TD>
                  <VerificationBadge verification={p.verification as Verification} />
                </TD>
                <TD className="hidden whitespace-nowrap text-fg-muted md:table-cell">{displayText(p.appVersion)}</TD>
                <TD className="whitespace-nowrap text-fg-muted">{relativeTime(p.lastCheckInAt)}</TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}

const COUNT_LABELS: Record<string, string> = {
  items: 'Menu items',
  categories: 'Categories',
  customers: 'Customers',
  teamMembers: 'Team members',
  tables: 'Tables',
  invoices: 'Bills',
  orders: 'Orders',
};

function Counts({ store: s }: { store: AppBusinessDetail }) {
  const rows = Object.entries(s.counts).sort(([a], [b]) => a.localeCompare(b));
  return (
    <SectionCard title="On the phone" flush>
      {rows.length === 0 ? (
        <EmptyState title="No counts" description="The phone has not sent any counts yet." />
      ) : (
        <Table>
          <tbody>
            {rows.map(([name, n]) => (
              <TR key={name}>
                <TD>{COUNT_LABELS[name] ?? name}</TD>
                <TD align="right" className="tabular">
                  {formatCount(n)}
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}
