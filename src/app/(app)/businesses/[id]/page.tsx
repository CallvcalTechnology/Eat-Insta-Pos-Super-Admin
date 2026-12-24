'use client';

// One business (Callvcal's TenantDetailPage), made in the app or on the web: what we know about it, its
// owner, activation key, plan, devices, sales, saved data, people and outlets, and what admins did to it. Each kind shows the tabs
// it has something for. The open tab is in the address, so a refresh or a shared link reopens it.

import * as React from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Ban, Power, RotateCcw, Trash2 } from 'lucide-react';
import { unusualState } from '@/components/business/cells';
import { MembersTable } from '@/components/business/members-table';
import { ActivityTab } from '@/components/business/record/activity-tab';
import { DevicesTab } from '@/components/business/record/devices-tab';
import { KeyTab } from '@/components/business/record/key-tab';
import { OutletsTab } from '@/components/business/record/outlets-tab';
import { OverviewTab } from '@/components/business/record/overview-tab';
import { SalesTab } from '@/components/business/record/sales-tab';
import { SavedDataTab } from '@/components/business/record/saved-data-tab';
import { SubscriptionTab } from '@/components/business/record/subscription-tab';
import { BusinessStatusDialog, type BusinessDialog } from '@/components/business/status-dialogs';
import { DetailPage } from '@/components/frame/detail-page';
import { SkeletonFacts, SkeletonMetrics } from '@/components/frame/skeletons';
import { SkeletonKeyShare } from '@/components/keys/key-share-card';
import { SkeletonPlan } from '@/components/subscriptions/account-plan';
import { Button } from '@/components/ui/button';
import { LoadingState } from '@/components/ui/states';
import type { BusinessDetail, BusinessKind } from '@/lib/api/types';
import { businessName } from '@/lib/business';
import { displayText } from '@/lib/format';
import { useBusiness, useBusinessStatus } from '@/lib/hooks/business-management';

const TABS = [
  { id: 'overview', label: 'Overview', kinds: ['APP', 'WEB'] },
  { id: 'key', label: 'Activation key', kinds: ['APP'] },
  { id: 'subscription', label: 'Subscription', kinds: ['APP'] },
  { id: 'devices', label: 'Devices', kinds: ['APP'] },
  { id: 'sales', label: 'Sales', kinds: ['APP'] },
  // Its address is from when it held the backup files only: links to it still open it.
  { id: 'backups', label: 'Saved data', kinds: ['APP'] },
  { id: 'members', label: 'Members', kinds: ['WEB'] },
  { id: 'outlets', label: 'Brands & outlets', kinds: ['WEB'] },
  { id: 'activity', label: 'Activity', kinds: ['APP', 'WEB'] },
] as const satisfies ReadonlyArray<{ id: string; label: string; kinds: readonly BusinessKind[] }>;

const tabsOf = (kind: BusinessKind) => TABS.filter((t) => (t.kinds as readonly BusinessKind[]).includes(kind));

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
  const query = useBusiness(id);
  const b = query.data;
  const [dialog, setDialog] = React.useState<BusinessDialog | null>(null);
  const tabs = b ? tabsOf(b.kind) : [];
  const tab = tabs.find((t) => t.id === wanted)?.id ?? 'overview';
  const under = b ? [unusualState(b), b.owner ? displayText(b.owner.name) : null, b.place ? displayText(b.place) : null, b.name.trim() ? b.businessKey : null].filter(Boolean).join(' · ') : '';

  return (
    <DetailPage
      title={b ? businessName(b) : 'Business'}
      // A blank line holds the subtitle's place, so the title does not move when it comes.
      subtitle={b ? under || undefined : '\u00a0'}
      query={query}
      loadingLabel="Loading the business…"
      skeleton={
        wanted === 'key' ? (
          <>
            <SkeletonKeyShare />
            <SkeletonFacts rows={6} action="sm" />
          </>
        ) : wanted === 'subscription' ? (
          <SkeletonPlan />
        ) : wanted === 'backups' ? (
          <>
            <SkeletonFacts rows={6} action="sm" lastButton />
            <SkeletonFacts rows={3} />
            <SkeletonFacts rows={3} action="sm" />
          </>
        ) : (
          <>
            <SkeletonMetrics />
            <SkeletonFacts rows={14} />
          </>
        )
      }
      tabs={{
        label: 'Business',
        links: tabs.map((t) => ({ href: t.id === 'overview' ? `/businesses/${id}` : `/businesses/${id}?tab=${t.id}`, label: t.label, active: t.id === tab })),
      }}
      actions={b ? <Actions business={b} onAsk={setDialog} /> : null}
    >
      {b ? (
        <>
          {tab === 'overview' ? <OverviewTab business={b} /> : null}
          {tab === 'key' ? <KeyTab business={b} onAsk={setDialog} /> : null}
          {tab === 'subscription' ? <SubscriptionTab business={b} /> : null}
          {tab === 'devices' && b.app ? <DevicesTab devices={b.app.deviceList} total={b.devices ?? 0} /> : null}
          {tab === 'sales' ? <SalesTab business={b} /> : null}
          {tab === 'backups' && b.app ? <SavedDataTab business={b} app={b.app} /> : null}
          {tab === 'members' ? <MembersTable businessId={b.id} closed={b.status === 'CLOSED'} /> : null}
          {tab === 'outlets' && b.web ? <OutletsTab business={b} web={b.web} /> : null}
          {tab === 'activity' ? <ActivityTab business={b} /> : null}
          {dialog ? <BusinessStatusDialog dialog={dialog} onClose={() => setDialog(null)} /> : null}
        </>
      ) : null}
    </DetailPage>
  );
}

/** What can be done to a business from where it stands, the same for both kinds. */
function Actions({ business: b, onAsk }: { business: BusinessDetail; onAsk: (dialog: BusinessDialog) => void }) {
  const change = useBusinessStatus();
  if (b.status === 'CLOSED') {
    return (
      <Button variant="primary" loading={change.isPending} onClick={() => change.mutate({ id: b.id, change: 'RESTORE' })}>
        <RotateCcw /> Restore business
      </Button>
    );
  }
  return (
    <>
      {b.status === 'TRIAL' ? (
        <Button loading={change.isPending} onClick={() => change.mutate({ id: b.id, change: 'ACTIVATE' })}>
          <Power /> Take off trial
        </Button>
      ) : null}
      {b.status === 'SUSPENDED' ? (
        <Button variant="primary" loading={change.isPending} onClick={() => change.mutate({ id: b.id, change: 'REACTIVATE' })}>
          <RotateCcw /> Reactivate
        </Button>
      ) : (
        <Button onClick={() => onAsk({ change: 'SUSPEND', business: b })}>
          <Ban /> Suspend
        </Button>
      )}
      <Button variant="danger" onClick={() => onAsk({ change: 'CLOSE', business: b })}>
        <Trash2 /> Close business
      </Button>
    </>
  );
}
