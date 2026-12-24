'use client';

// A business at a glance: its figures, what we know about it, and its owner's account. An app business
// adds what it tells its guests, what its phone counts, and "Erase business details" (on an owner's request).

import * as React from 'react';
import { Eraser, IndianRupee, Receipt, Smartphone, Store, Users } from 'lucide-react';
import { BusinessStatusBadge, KindBadge } from '@/components/business/cells';
import { StoreDetailsCard } from '@/components/business/record/store-details-card';
import { Facts, SectionCard } from '@/components/frame/detail-page';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { GeoCredit, IpPlaceText } from '@/components/geo/ip-place';
import { RecordLink } from '@/components/shell/record-link';
import { PlanText } from '@/components/subscriptions/plan-text';
import { KeyStatusBadge, SalesUploadBadge } from '@/components/status/badges';
import { signInText } from '@/components/users/cells';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { EmptyState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { rupeesWhole } from '@/lib/analytics/format';
import type { AppBusinessPart, BusinessDetail, WebBusinessPart } from '@/lib/api/types';
import { businessName, isHeld } from '@/lib/business';
import { displayText, formatCount, formatDateTime, formatPhone, relativeTime } from '@/lib/format';
import { useEraseBusinessDetails } from '@/lib/hooks/business-management';

type Row = { label: string; value: React.ReactNode; hint?: React.ReactNode };

export function OverviewTab({ business: b }: { business: BusinessDetail }) {
  return (
    <>
      <Figures business={b} />
      <Details business={b} />
      {b.app && !b.detailsErasedAt ? <StoreDetailsCard app={b.app} /> : null}
      <Owner business={b} />
      {b.app ? <OnThePhone counts={b.app.counts} /> : null}
      {b.web && b.web.legalEntities.length > 0 ? <Legal entities={b.web.legalEntities} /> : null}
    </>
  );
}

function Figures({ business: b }: { business: BusinessDetail }) {
  const active = b.lastActiveAt ? `Active ${relativeTime(b.lastActiveAt)}` : 'Never active';
  const sold = b.kind === 'WEB' ? 'Billed on the web' : b.salesUpload === 'NONE' ? 'Its phone sends no sales' : 'From its phones';
  return (
    <MetricBand>
      <MetricCard icon={IndianRupee} tone="success" label="Net sales, 30 days" value={rupeesWhole(b.last30.netMinor)} hint={sold} />
      <MetricCard icon={Receipt} tone="warning" label="Bills, 30 days" value={formatCount(b.last30.bills)} hint={sold} />
      {b.kind === 'APP' ? (
        <MetricCard icon={Smartphone} label="Devices" value={formatCount(b.devices ?? 0)} hint={active} />
      ) : (
        <MetricCard icon={Store} label="Outlets" value={formatCount(b.outlets ?? 0)} hint={active} />
      )}
      <MetricCard icon={Users} tone="info" label="Members" value={b.members === null ? '—' : formatCount(b.members)} hint={b.kind === 'APP' ? 'Its team on the phone' : 'Active in its team'} />
    </MetricBand>
  );
}

function appRows(b: BusinessDetail, app: AppBusinessPart): Row[] {
  const address = [app.addressLine, app.city, app.state, app.pincode].filter(Boolean).join(', ');
  return [
    { label: 'Legal name', value: displayText(app.legalName) },
    { label: 'Type', value: b.type ? `${displayText(b.type.category)} · ${displayText(b.type.type)}` : 'Not chosen' },
    { label: 'Address', value: displayText(address) },
    { label: 'Phone', value: formatPhone(app.phone) },
    { label: 'Email', value: displayText(app.email) },
    { label: 'GSTIN', value: <span className="font-mono">{displayText(app.gstin)}</span> },
    { label: 'GST registration', value: displayText(app.gstRegistration) },
    { label: 'FSSAI', value: displayText(app.fssaiNo) },
    { label: 'Time zone', value: displayText(app.timezone) },
    { label: 'Business Key', value: <span className="font-mono">{b.businessKey}</span> },
    {
      label: 'Activation key',
      value: b.activationKey ? (
        <span className="inline-flex items-center gap-2">
          <RecordLink href={`/keys/${b.activationKey.id}`} className="font-mono">
            {b.activationKey.shortName}
          </RecordLink>
          <KeyStatusBadge status={b.activationKey.status} deactivated={b.key !== null && isHeld(b)} />
        </span>
      ) : (
        '—'
      ),
    },
    ...(b.subscription ? [{ label: 'Plan', value: <PlanText plan={b.subscription} /> }] : []),
    { label: 'Sales upload', value: <SalesUploadBadge upload={b.salesUpload ?? 'NONE'} /> },
    { label: 'Last cloud backup', value: b.lastBackupAt ? formatDateTime(b.lastBackupAt) : 'None yet' },
    { label: 'First seen', value: formatDateTime(b.createdAt) },
    {
      label: 'Registered from',
      value: <IpPlaceText place={app.registeredFrom} />,
      hint: app.registeredFrom ? (
        <>
          the phone’s IP, approximate · <GeoCredit />
        </>
      ) : (
        'not recorded'
      ),
    },
    { label: 'Last update from the phone', value: formatDateTime(app.infoUpdatedAt) },
    ...(b.detailsErasedAt ? [{ label: 'Details erased', value: formatDateTime(b.detailsErasedAt), hint: 'on the owner’s request' }] : []),
  ];
}

const webRows = (b: BusinessDetail): Row[] => [
  { label: 'Type', value: b.type ? `${displayText(b.type.category)} · ${displayText(b.type.type)}` : 'Not chosen' },
  { label: 'Place', value: displayText(b.place) },
  { label: 'Phone', value: formatPhone(b.contactPhone) },
  { label: 'Since', value: formatDateTime(b.createdAt) },
];

function Details({ business: b }: { business: BusinessDetail }) {
  const [asking, setAsking] = React.useState(false);
  const erase = useEraseBusinessDetails(b.id);
  return (
    <SectionCard title="This business">
      <Facts
        rows={[
          {
            label: 'Status',
            value: (
              <span className="inline-flex flex-wrap items-center gap-2">
                <BusinessStatusBadge status={b.status} notStarted={b.notStarted} />
                {b.statusChangedAt ? (
                  <span className="text-xs text-fg-muted">
                    {formatDateTime(b.statusChangedAt)} by {displayText(b.statusChangedBy)}
                    {b.statusReason ? ` · ${displayText(b.statusReason)}` : ''}
                  </span>
                ) : null}
              </span>
            ),
          },
          { label: 'Made in', value: <KindBadge kind={b.kind} /> },
          { label: 'Name', value: displayText(b.name) },
          ...(b.app ? appRows(b, b.app) : webRows(b)),
          { label: 'Business ID', value: <span className="font-mono text-xs">{b.id}</span> },
          // Last and quiet: it is for an owner's request, and cannot be undone.
          ...(b.kind === 'APP' && !b.detailsErasedAt
            ? [
                {
                  label: 'On an owner’s request',
                  value: (
                    <Button size="sm" onClick={() => setAsking(true)}>
                      <Eraser /> Erase business details
                    </Button>
                  ),
                },
              ]
            : []),
        ]}
      />
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`Erase the business details of ${businessName(b)}?`}
        description={
          <div className="space-y-2">
            <p>
              Its name, owner, address, phone, email, GSTIN, FSSAI, store details, PIN facts, daily copy and cloud backups are deleted for good. The ID, the Business Key
              and the dates stay.
            </p>
            <p>Its public photos are deleted too, so its menu loses the pictures that use them.</p>
            <p>This cannot be undone. With nothing left here, the owner can restore only from a file or their old phone.</p>
            <p>Its devices are erased on their own pages, and its sales on the Sales tab.</p>
          </div>
        }
        confirmLabel="Erase business details"
        tone="danger"
        loading={erase.isPending}
        onConfirm={() => erase.mutate(undefined, { onSuccess: () => setAsking(false) })}
      />
    </SectionCard>
  );
}

function Owner({ business: b }: { business: BusinessDetail }) {
  const account = b.ownerAccount;
  if (!b.owner || !account) {
    return (
      <SectionCard title="Owner" flush>
        {b.detailsErasedAt ? (
          <EmptyState title="Details erased" description="We erased its owner and details on request. They come back only if the owner agrees to the notice again." />
        ) : b.kind === 'APP' ? (
          <EmptyState title="Not verified" description="Nobody has signed in on its phone yet. The owner shows here once they do." />
        ) : (
          <EmptyState title="No owner" />
        )}
      </SectionCard>
    );
  }
  return (
    <SectionCard title="Owner">
      <Facts
        rows={[
          {
            label: 'Name',
            value: (
              <span className="inline-flex flex-wrap items-center gap-2">
                <RecordLink href={`/users/${b.owner.userId}`}>{displayText(b.owner.name)}</RecordLink>
                {b.ownerVerified ? null : <Badge tone="neutral">Not verified</Badge>}
              </span>
            ),
            hint: b.ownerVerified ? undefined : 'nobody has signed in on its phone yet',
          },
          { label: 'Email', value: displayText(b.owner.email) },
          { label: 'Signs in with', value: signInText(account.signsInWith) },
          // An app business has a plan of its own, shown with its details.
          ...(b.kind === 'WEB' ? [{ label: 'Plan', value: <PlanText plan={account.plan} /> }] : []),
          { label: 'Last sign-in', value: formatDateTime(account.lastLoginAt) },
          { label: 'Account since', value: formatDateTime(account.createdAt) },
          {
            label: 'Signed up from',
            value: <IpPlaceText place={account.signupPlace} />,
            hint: account.signupPlace ? (
              <>
                approximate, from the IP · <GeoCredit />
              </>
            ) : (
              'not recorded'
            ),
          },
        ]}
      />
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

function OnThePhone({ counts }: { counts: Record<string, number> }) {
  const rows = Object.entries(counts).sort(([a], [b]) => a.localeCompare(b));
  return (
    <SectionCard title="On the phone" flush>
      {rows.length === 0 ? (
        <EmptyState title="No counts" description="The phone has not sent any counts yet." />
      ) : (
        <Table>
          <tbody>
            {rows.map(([name, n]) => (
              <TR key={name}>
                <TD>{COUNT_LABELS[name] ?? displayText(name)}</TD>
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

function Legal({ entities }: { entities: WebBusinessPart['legalEntities'] }) {
  return (
    <SectionCard title="Legal" flush>
      <Table>
        <THead>
          <tr>
            <TH>Legal name</TH>
            <TH>Trade name</TH>
            <TH>PAN</TH>
          </tr>
        </THead>
        <tbody>
          {entities.map((l) => (
            <TR key={l.id}>
              <TD className="font-semibold">{displayText(l.legalName)}</TD>
              <TD>{displayText(l.tradeName)}</TD>
              <TD className="font-mono text-xs">{displayText(l.pan)}</TD>
            </TR>
          ))}
        </tbody>
      </Table>
    </SectionCard>
  );
}
