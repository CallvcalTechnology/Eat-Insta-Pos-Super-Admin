'use client';

// One business (Callvcal's TenantDetailPage): its people, stores, brands and outlets, and what admins
// did to it. The open tab is in the address, so a refresh or a shared link reopens it.

import * as React from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Ban, IndianRupee, Power, Receipt, RotateCcw, Store, Tags, Trash2, Users } from 'lucide-react';
import { ActivityList } from '@/components/admin/activity-list';
import { BrandTypeDialog } from '@/components/business/brand-type-dialog';
import { BusinessStatusBadge } from '@/components/business/cells';
import { MembersTable } from '@/components/business/members-table';
import { BusinessStatusDialog, type BusinessDialog } from '@/components/business/status-dialogs';
import { DetailPage, Facts, SectionCard } from '@/components/frame/detail-page';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { RestaurantsTable } from '@/components/restaurants/restaurants-table';
import { RecordLink } from '@/components/shell/record-link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RowMenu, RowMenuItem } from '@/components/ui/menu';
import { EmptyState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { rupeesWhole } from '@/lib/analytics/format';
import type { BusinessDetail } from '@/lib/api/types';
import { displayText, formatCount, formatDate, formatDateTime, formatPhone, relativeTime } from '@/lib/format';
import { useBusiness, useBusinessStatus } from '@/lib/hooks/business-management';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'members', label: 'Members' },
  { id: 'stores', label: 'Stores' },
  { id: 'outlets', label: 'Brands & outlets' },
  { id: 'activity', label: 'Activity' },
] as const;

// `useParams` and `useSearchParams` suspend under Cache Components (see the key page).
export default function BusinessPage() {
  return (
    <React.Suspense fallback={<LoadingState label="Loading the business…" />}>
      <BusinessView />
    </React.Suspense>
  );
}

function BusinessView() {
  const { id } = useParams<{ id: string }>();
  const wanted = useSearchParams().get('tab');
  const tab = TABS.find((t) => t.id === wanted)?.id ?? 'overview';
  const query = useBusiness(id);
  const b = query.data;
  const change = useBusinessStatus();
  const [dialog, setDialog] = React.useState<BusinessDialog | null>(null);

  return (
    <DetailPage
      title={b ? displayText(b.name) : 'Business'}
      subtitle={b?.owner ? `${displayText(b.owner.name)}${b.place ? ` · ${displayText(b.place)}` : ''}` : undefined}
      query={query}
      loadingLabel="Loading the business…"
      tabs={{
        label: 'Business',
        links: TABS.map((t) => ({ href: t.id === 'overview' ? `/businesses/${id}` : `/businesses/${id}?tab=${t.id}`, label: t.label, active: t.id === tab })),
      }}
      actions={
        !b ? null : b.status === 'CLOSED' ? (
          <Button variant="primary" loading={change.isPending} onClick={() => change.mutate({ id, change: 'RESTORE' })}>
            <RotateCcw /> Restore business
          </Button>
        ) : (
          <>
            {b.status === 'TRIAL' ? (
              <Button loading={change.isPending} onClick={() => change.mutate({ id, change: 'ACTIVATE' })}>
                <Power /> Take off trial
              </Button>
            ) : null}
            {b.status === 'SUSPENDED' ? (
              <Button variant="primary" loading={change.isPending} onClick={() => change.mutate({ id, change: 'REACTIVATE' })}>
                <RotateCcw /> Reactivate
              </Button>
            ) : (
              <Button onClick={() => setDialog({ change: 'SUSPEND', business: b })}>
                <Ban /> Suspend
              </Button>
            )}
            <Button variant="danger" onClick={() => setDialog({ change: 'CLOSE', business: b })}>
              <Trash2 /> Close business
            </Button>
          </>
        )
      }
    >
      {b ? (
        <>
          {tab === 'overview' ? <Overview business={b} /> : null}
          {tab === 'members' ? <MembersTable businessId={b.id} closed={b.status === 'CLOSED'} /> : null}
          {tab === 'stores' ? (
            <SectionCard title="Stores" flush>
              {b.storeList.length === 0 ? (
                <EmptyState title="No stores" description="A store appears here once its phone sends its sales to Eatinsta." />
              ) : (
                <RestaurantsTable restaurants={b.storeList} />
              )}
            </SectionCard>
          ) : null}
          {tab === 'outlets' ? <Outlets business={b} /> : null}
          {tab === 'activity' ? <ActivityList items={b.activity} empty="What admins do to this business shows here." /> : null}
          {dialog ? <BusinessStatusDialog dialog={dialog} onClose={() => setDialog(null)} /> : null}
        </>
      ) : null}
    </DetailPage>
  );
}

function Overview({ business: b }: { business: BusinessDetail }) {
  return (
    <>
      <MetricBand>
        <MetricCard icon={IndianRupee} tone="success" label="Net sales, 30 days" value={rupeesWhole(b.last30.netMinor)} hint="From its uploading stores" />
        <MetricCard icon={Receipt} tone="warning" label="Bills, 30 days" value={formatCount(b.last30.bills)} />
        <MetricCard icon={Store} label="Stores" value={formatCount(b.stores)} hint={`${formatCount(b.outlets)} outlets on the web`} />
        <MetricCard icon={Users} tone="info" label="Members" value={formatCount(b.members)} hint={b.lastActiveAt ? `Active ${relativeTime(b.lastActiveAt)}` : 'Never active'} />
      </MetricBand>
      <SectionCard title="This business">
        <Facts
          rows={[
            {
              label: 'Status',
              value: (
                <span className="inline-flex flex-wrap items-center gap-2">
                  <BusinessStatusBadge status={b.status} />
                  {b.statusChangedAt ? (
                    <span className="text-xs text-fg-muted">
                      {formatDateTime(b.statusChangedAt)} by {displayText(b.statusChangedBy)}
                      {b.statusReason ? ` · ${displayText(b.statusReason)}` : ''}
                    </span>
                  ) : null}
                </span>
              ),
            },
            { label: 'Name', value: displayText(b.name) },
            {
              label: 'Owner',
              value: b.owner ? (
                <RecordLink href={`/users/${b.owner.userId}`}>
                  {displayText(b.owner.name)}
                </RecordLink>
              ) : (
                'No owner'
              ),
            },
            { label: "Owner's phone", value: formatPhone(b.owner?.phone) },
            { label: "Owner's email", value: displayText(b.owner?.email) },
            { label: 'Type', value: b.type ? `${b.type.category} · ${b.type.type}` : 'Not chosen' },
            { label: 'Place', value: displayText(b.place) },
            { label: 'Since', value: formatDateTime(b.createdAt) },
            { label: 'Business ID', value: <span className="font-mono text-xs">{b.id}</span> },
          ]}
        />
      </SectionCard>
      {b.legalEntities.length > 0 ? (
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
              {b.legalEntities.map((l) => (
                <TR key={l.id}>
                  <TD className="font-semibold">{displayText(l.legalName)}</TD>
                  <TD>{displayText(l.tradeName)}</TD>
                  <TD className="font-mono text-xs">{displayText(l.pan)}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        </SectionCard>
      ) : null}
    </>
  );
}

const OUTLET_STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'neutral' }> = {
  ACTIVE: { label: 'Open', tone: 'success' },
  TEMPORARILY_CLOSED: { label: 'Closed for now', tone: 'warning' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
};

function Outlets({ business: b }: { business: BusinessDetail }) {
  const [retyping, setRetyping] = React.useState<BusinessDetail['brandList'][number] | null>(null);
  // A closed business is left as it was, like its people.
  const closed = b.status === 'CLOSED';
  return (
    <>
      {retyping ? <BrandTypeDialog businessId={b.id} brand={retyping} onClose={() => setRetyping(null)} /> : null}
      <SectionCard title="Brands" flush>
        {b.brandList.length === 0 ? (
          <EmptyState title="No brands" description="A brand appears here once the owner sets up a business on the web." />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Brand</TH>
                <TH>Type</TH>
                <TH>Since</TH>
                <TH className="w-12" align="right">
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <tbody>
              {b.brandList.map((x) => (
                <TR key={x.id}>
                  <TD className="font-semibold">{displayText(x.name)}</TD>
                  <TD>{x.type ? `${x.category} · ${x.type}` : <span className="text-fg-muted">Not chosen</span>}</TD>
                  <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatDate(x.createdAt)}</TD>
                  <TD align="right">
                    {closed ? null : (
                      <RowMenu label={`Actions for ${displayText(x.name)}`}>
                        <RowMenuItem onSelect={() => setRetyping(x)}>
                          <Tags /> Change type
                        </RowMenuItem>
                      </RowMenu>
                    )}
                  </TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </SectionCard>
      <SectionCard title="Outlets" flush>
        {b.outletList.length === 0 ? (
          <EmptyState title="No outlets" />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Outlet</TH>
                <TH>Address</TH>
                <TH>GSTIN</TH>
                <TH>Licences</TH>
                <TH>Status</TH>
              </tr>
            </THead>
            <tbody>
              {b.outletList.map((o) => {
                const status = OUTLET_STATUS[o.status] ?? { label: o.status, tone: 'neutral' as const };
                return (
                  <TR key={o.id}>
                    <TD>
                      <p className="font-semibold">{displayText(o.name)}</p>
                      <p className="font-mono text-[11px] text-fg-muted">{displayText(o.code)}</p>
                    </TD>
                    <TD className="max-w-80 text-fg-muted">{displayText(o.address)}</TD>
                    <TD className="font-mono text-xs">{displayText(o.gstin)}</TD>
                    <TD className="text-[12px]">{o.licences.length > 0 ? o.licences.map((l) => `${l.type} ${displayText(l.number)}`).join(', ') : '—'}</TD>
                    <TD>
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </TD>
                  </TR>
                );
              })}
            </tbody>
          </Table>
        )}
      </SectionCard>
    </>
  );
}
