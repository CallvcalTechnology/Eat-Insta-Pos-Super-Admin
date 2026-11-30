'use client';

// One activation key: how to share it (QR, WhatsApp message), what we know of
// it, and the installs that use it. Revoke is the page's one action.

import * as React from 'react';
import { useParams } from 'next/navigation';
import { Ban } from 'lucide-react';
import { DetailPage, Facts, SectionCard } from '@/components/frame/detail-page';
import { KeyShareCard } from '@/components/keys/key-share-card';
import { RevokeKeyDialog } from '@/components/keys/revoke-key-dialog';
import { KeyStatusBadge, RestaurantsBadge } from '@/components/status/badges';
import { Button } from '@/components/ui/button';
import { EmptyState, LoadingState } from '@/components/ui/states';
import { formatDateTime, formatPhone, relativeTime } from '@/lib/format';
import { useKey } from '@/lib/hooks/keys';
import type { KeyDetail } from '@/lib/api/types';

// `useParams` suspends under Cache Components when the id is only known at
// request time (node_modules/next/dist/docs, use-params "Cache Components"),
// so the page reads it inside a Suspense boundary.
export default function KeyPage() {
  return (
    <React.Suspense fallback={<LoadingState label="Loading the key…" />}>
      <KeyView />
    </React.Suspense>
  );
}

function KeyView() {
  const { id } = useParams<{ id: string }>();
  const query = useKey(id);
  const key = query.data;
  const [revoking, setRevoking] = React.useState(false);

  return (
    <DetailPage
      title={key?.shortName ?? 'Activation key'}
      subtitle={key?.label}
      query={query}
      loadingLabel="Loading the key…"
      actions={
        key?.status === 'ACTIVE' ? (
          <Button variant="danger" onClick={() => setRevoking(true)}>
            <Ban /> Revoke
          </Button>
        ) : null
      }
    >
      {key ? (
        <>
          {key.status === 'ACTIVE' ? (
            <KeyShareCard keyDetail={key} />
          ) : (
            <SectionCard title="Share this key" flush>
              <EmptyState
                title="A revoked key is not shared"
                description="It cannot sign up a new install. Make a new key for this restaurant if it needs one."
              />
            </SectionCard>
          )}
          <KeyFacts keyDetail={key} />
          <SectionCard title="Installs on this key" flush>
            <EmptyState
              title={`${key.installCount} ${key.installCount === 1 ? 'install' : 'installs'}`}
              description="The installs list comes with the Installs page."
            />
          </SectionCard>
          <RevokeKeyDialog target={revoking ? key : null} onClose={() => setRevoking(false)} />
        </>
      ) : null}
    </DetailPage>
  );
}

function KeyFacts({ keyDetail: k }: { keyDetail: KeyDetail }) {
  return (
    <SectionCard title="This key">
      <Facts
        rows={[
          { label: 'Status', value: <KeyStatusBadge status={k.status} /> },
          ...(k.status === 'REVOKED'
            ? [{ label: 'Revoked on', value: `${formatDateTime(k.revokedAt)}${k.revokedReason ? ` · ${k.revokedReason}` : ''}` }]
            : []),
          { label: 'For', value: k.label },
          { label: "Owner's phone", value: formatPhone(k.phone) },
          { label: 'Note', value: k.note ?? '—' },
          {
            label: 'Installs',
            value: (
              <span className="inline-flex items-center gap-2">
                <span className="tabular">{k.installCount}</span>
                <RestaurantsBadge count={k.activeRestaurants} />
              </span>
            ),
          },
          { label: 'Last check-in', value: relativeTime(k.lastCheckInAt) },
          { label: 'Issued', value: formatDateTime(k.issuedAt), hint: 'inside the signed key' },
          { label: 'Made', value: `${formatDateTime(k.createdAt)}${k.origin === 'COMMAND' ? ' · by command' : ''}` },
        ]}
      />
    </SectionCard>
  );
}
