'use client';

// One store (M2a W1): what the server holds about it, its phones with a sales
// token, the figure checks, and parked rows counted by reason (never the rows).
// "Erase sales data" is the page's one action (on an emailed request, M2a-R23):
// every sale, bill and list the phone sent is deleted, the store's ID and dates
// stay, and the phone stops sending until its owner turns sales on again.
// "Sales" is the analytics Insights shows the owner, drawn by Insights' own
// components (W2).

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Eraser } from 'lucide-react';
import { DetailPage, Facts, SectionCard } from '@/components/frame/detail-page';
import { versionText } from '@/components/installs/installs-table';
import { DevicesTable, phoneShort } from '@/components/restaurants/devices-table';
import { FigureChecksTable } from '@/components/restaurants/figure-checks-table';
import { RestaurantSales } from '@/components/restaurants/restaurant-sales';
import { storeName } from '@/components/restaurants/restaurants-table';
import { ClockBadge, FiguresBadge, UploadStatusBadge } from '@/components/status/badges';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { EmptyState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import {
  billsAndNet,
  displayText,
  formatBusinessDate,
  formatDateTime,
  formatPhone,
  skewText,
} from '@/lib/format';
import { useEraseRestaurant, useRestaurant } from '@/lib/hooks/restaurants';
import type { ParkedCount, RestaurantDetail } from '@/lib/api/types';

export const ERASE_SALES_QUESTION =
  "Erase every sale, bill and list this store's phone sent? The store's ID and the dates stay. The phone stops sending until its owner turns sales on again.";

// `useParams` suspends under Cache Components (see the key page).
export default function RestaurantPage() {
  return (
    <React.Suspense fallback={<LoadingState label="Loading the store…" />}>
      <RestaurantView />
    </React.Suspense>
  );
}

function RestaurantView() {
  const { id } = useParams<{ id: string }>();
  const query = useRestaurant(id);
  const erase = useEraseRestaurant();
  const store = query.data;
  const [asking, setAsking] = React.useState(false);

  return (
    <DetailPage
      title={store ? storeName(store) : 'Store'}
      subtitle={store ? `Workspace ${displayText(store.tenant.name)}` : undefined}
      query={query}
      loadingLabel="Loading the store…"
      actions={
        store && store.status !== 'ERASED' ? (
          <Button variant="danger" onClick={() => setAsking(true)}>
            <Eraser /> Erase sales data
          </Button>
        ) : null
      }
    >
      {store ? (
        <>
          <StoreFacts store={store} />
          <SectionCard title="Devices" flush>
            {store.devices.length === 0 ? (
              <EmptyState title="No phones" description="A phone appears here once it sets up the upload." />
            ) : (
              <DevicesTable restaurantId={store.id} devices={store.devices} uploaderId={store.uploader?.syncDeviceId ?? null} />
            )}
          </SectionCard>
          <SectionCard title="Figures check" flush>
            {store.figureChecks.length === 0 ? (
              <EmptyState
                title="No figure checks"
                description="The phone asks for one after an upload that leaves it level with Eatinsta."
              />
            ) : (
              <FigureChecksTable checks={store.figureChecks} />
            )}
          </SectionCard>
          <ParkedRows parked={store.parked} />
          <RestaurantSales store={store} />
          <ConfirmDialog
            open={asking}
            onOpenChange={setAsking}
            title="Erase sales data?"
            description={ERASE_SALES_QUESTION}
            confirmLabel="Erase sales data"
            tone="danger"
            loading={erase.isPending}
            onConfirm={() => erase.mutate(store.id, { onSuccess: () => setAsking(false) })}
          />
        </>
      ) : null}
    </DetailPage>
  );
}

function StoreFacts({ store: s }: { store: RestaurantDetail }) {
  const up = s.uploader;
  return (
    <SectionCard title="This store">
      <Facts
        rows={[
          {
            label: 'State',
            value: (
              <span className="inline-flex flex-wrap gap-1.5">
                <UploadStatusBadge store={s} />
                <FiguresBadge figures={s.figures} />
                <ClockBadge skewSeconds={up?.clockSkewSeconds} />
              </span>
            ),
          },
          { label: 'Name', value: displayText(s.name) },
          { label: 'Store ID', value: <span className="font-mono text-xs">{s.id}</span>, hint: "the phone's business ID" },
          { label: 'Workspace', value: displayText(s.tenant.name) },
          { label: 'Owner', value: displayText(s.owner.name) },
          { label: "Owner's phone", value: formatPhone(s.owner.phone) },
          { label: "Owner's email", value: displayText(s.owner.email) },
          { label: 'Adopted', value: formatDateTime(s.adoptedAt) },
          {
            label: 'Uploading phone',
            value: up ? (
              <span className="inline-flex items-center gap-2">
                <span className="font-mono text-xs" title={up.deviceId}>
                  {phoneShort(up)}
                </span>
                <Link href={`/installs/${up.installId}`} className="hover:text-primary hover:underline">
                  Install
                </Link>
              </span>
            ) : (
              '—'
            ),
          },
          { label: 'Last hello', value: formatDateTime(up?.lastHelloAt) },
          // The store's latest upload from any of its phones, as the list
          // sorts and Insights says; each phone's own push is in Devices.
          { label: 'Last upload', value: formatDateTime(s.lastUploadAt) },
          { label: 'Phone clock', value: skewText(up?.clockSkewSeconds) },
          { label: 'App version', value: up ? versionText(up) : '—' },
          {
            label: 'Sales held',
            value: s.dataFrom !== null && s.dataTo !== null ? `${formatBusinessDate(s.dataFrom)} – ${formatBusinessDate(s.dataTo)}` : '—',
            hint: s.dataFrom !== null ? 'business dates' : undefined,
          },
          { label: 'Last 30 days', value: <span className="tabular">{billsAndNet(s.last30.bills, s.last30.netMinor)}</span> },
          {
            label: 'Figure checks',
            value: <span className="tabular">{`${s.figures.checked} checked · ${s.figures.mismatched} differ`}</span>,
          },
          {
            label: 'Erased on',
            value: formatDateTime(s.erasedAt),
            hint: s.erasedAt ? (s.erasedBy === 'ADMIN' ? 'by us' : s.erasedBy === 'OWNER' ? 'by the owner' : undefined) : undefined,
          },
        ]}
      />
    </SectionCard>
  );
}

/** Counts by reason, most first. Only the reason and the count are read from each entry. */
function ParkedRows({ parked }: { parked: readonly ParkedCount[] }) {
  const rows = parked
    .map((p) => ({ reason: p.reason, count: p.count }))
    .sort((a, b) => b.count - a.count || (a.reason < b.reason ? -1 : a.reason > b.reason ? 1 : 0));
  return (
    <SectionCard title="Parked rows" flush>
      {rows.length === 0 ? (
        <EmptyState title="No parked rows" description="Every row the phone sent was applied." />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Reason</TH>
              <TH align="right">Rows</TH>
            </tr>
          </THead>
          <tbody>
            {rows.map((r) => (
              <TR key={r.reason}>
                <TD className="font-mono text-xs">{displayText(r.reason)}</TD>
                <TD align="right" className="tabular">
                  {r.count}
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}
