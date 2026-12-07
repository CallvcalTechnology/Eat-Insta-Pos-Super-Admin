'use client';

// One offline store: who it belongs to, its key, and every phone it runs on.
// A phone's page holds its history and "Erase personal data"; a store that sends
// its sales has a sales page (the "restaurants" pages) with its analytics and
// "Erase sales data".

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { BarChart3 } from 'lucide-react';
import { DetailPage, Facts, SectionCard } from '@/components/frame/detail-page';
import { osText } from '@/components/installs/installs-table';
import { storeName } from '@/components/restaurants/restaurants-table';
import { RecordLink } from '@/components/shell/record-link';
import { OwnerCell } from '@/components/stores/offline-stores-table';
import {
  ErasedBadge,
  KeyStatusBadge,
  SalesUploadBadge,
  VerificationBadge,
  WithdrawnBadge,
} from '@/components/status/badges';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { displayText, formatDateTime, formatPhone, relativeTime } from '@/lib/format';
import { useOfflineStore } from '@/lib/hooks/offline-stores';
import type { OfflineStoreDetail } from '@/lib/api/types';

// `useParams` suspends under Cache Components (see the key page).
export default function OfflineStorePage() {
  return (
    <React.Suspense fallback={<LoadingState label="Loading the store…" />}>
      <OfflineStoreView />
    </React.Suspense>
  );
}

function OfflineStoreView() {
  const { id } = useParams<{ id: string }>();
  const query = useOfflineStore(id);
  const store = query.data;

  return (
    <DetailPage
      title={store ? storeName(store) : 'Store'}
      subtitle={store?.key ? `Key ${store.key.shortName}` : undefined}
      query={query}
      loadingLabel="Loading the store…"
      actions={
        store?.online ? (
          <Link href={`/restaurants/${store.online.id}`} className={buttonVariants()}>
            <BarChart3 /> Sales
          </Link>
        ) : null
      }
    >
      {store ? (
        <>
          <StoreFacts store={store} />
          <SectionCard title="Phones" flush>
            {store.phoneList.length === 0 ? (
              <EmptyState
                title="No phones"
                description="Its phones were erased or withdrew consent; its sales page still has its uploads."
              />
            ) : (
              <>
                <Phones store={store} />
                {store.phones > store.phoneList.length ? (
                  <p className="border-t border-border px-5 py-3 text-xs text-fg-muted">
                    The {store.phoneList.length} latest of {store.phones} phones.
                  </p>
                ) : null}
              </>
            )}
          </SectionCard>
        </>
      ) : null}
    </DetailPage>
  );
}

function StoreFacts({ store: s }: { store: OfflineStoreDetail }) {
  return (
    <SectionCard title="This store">
      <Facts
        rows={[
          { label: 'Store name', value: displayText(s.name) },
          { label: 'Contact number', value: formatPhone(s.contactPhone), hint: s.contactPhone ? 'as the phone said' : undefined },
          { label: 'Owner', value: <OwnerCell store={s} /> },
          {
            label: 'Key',
            value: s.key ? (
              <span className="inline-flex items-center gap-2">
                <RecordLink href={`/keys/${s.key.id}`} className="font-mono">
                  {s.key.shortName}
                </RecordLink>
                <KeyStatusBadge status={s.key.status} />
              </span>
            ) : (
              '—'
            ),
          },
          { label: 'Sales upload', value: <SalesUploadBadge online={s.online} /> },
          { label: 'Phones', value: <span className="tabular">{s.phones}</span> },
          { label: 'First seen', value: formatDateTime(s.firstSeenAt) },
          { label: 'Last seen', value: formatDateTime(s.lastSeenAt) },
          { label: 'Store ID', value: <span className="font-mono text-xs">{s.id}</span>, hint: 'made by the app' },
        ]}
      />
    </SectionCard>
  );
}

function Phones({ store }: { store: OfflineStoreDetail }) {
  return (
    <Table>
      <THead>
        <tr>
          <TH>Phone</TH>
          <TH>State</TH>
          <TH className="hidden md:table-cell">App version</TH>
          <TH className="hidden lg:table-cell">Key</TH>
          <TH>Last check-in</TH>
        </tr>
      </THead>
      <tbody>
        {store.phoneList.map((p) => (
          <TR key={p.installId}>
            <TD className="max-w-60">
              <RecordLink href={`/installs/${p.installId}`} className="block truncate font-medium">
                {p.deviceModel ? displayText(p.deviceModel) : `Install ${p.installId.slice(0, 8)}`}
              </RecordLink>
              {osText(p) ? <div className="text-xs text-fg-muted">{osText(p)}</div> : null}
            </TD>
            <TD>
              <span className="inline-flex flex-wrap gap-1.5">
                <VerificationBadge verification={p.verification} />
                <WithdrawnBadge at={p.consentWithdrawnAt} />
                <ErasedBadge at={p.erasedByAdminAt} />
              </span>
            </TD>
            <TD className="hidden whitespace-nowrap text-fg-muted md:table-cell">{displayText(p.appVersion)}</TD>
            <TD className="hidden font-mono text-xs lg:table-cell">{p.keyShortName}</TD>
            <TD className="whitespace-nowrap text-fg-muted">{relativeTime(p.lastCheckInAt)}</TD>
          </TR>
        ))}
      </tbody>
    </Table>
  );
}
