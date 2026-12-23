'use client';

// One activation key: how to share it (QR, WhatsApp message), what we know of
// it, and the installs that use it. Revoke is the page's one action.

import * as React from 'react';
import { useParams } from 'next/navigation';
import { Ban } from 'lucide-react';
import { DetailPage, Facts, SectionCard } from '@/components/frame/detail-page';
import { BusinessRefCell } from '@/components/business/cells';
import { KeyShareCard } from '@/components/keys/key-share-card';
import { RevokeKeyDialog } from '@/components/keys/revoke-key-dialog';
import { KeyStatusBadge, RestaurantsBadge } from '@/components/status/badges';
import { useShell } from '@/components/shell/shell-context';
import { Button } from '@/components/ui/button';
import { InstallsTable } from '@/components/installs/installs-table';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { describeError } from '@/lib/describe-error';
import { displayText, formatDateTime, formatPhone, relativeTime } from '@/lib/format';
import { useInstalls } from '@/lib/hooks/installs';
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
  // A role may open keys and not installs; the server would refuse the list.
  const mayOpenInstalls = useShell()?.me.permissions.includes('installs') ?? true;

  return (
    <DetailPage
      title={key?.shortName ?? 'Activation key'}
      subtitle={key ? displayText(key.label) : undefined}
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
          {key.status === 'ACTIVE' && !key.business?.held ? (
            <KeyShareCard keyDetail={key} />
          ) : (
            <SectionCard title="Share this key" flush>
              {key.status === 'ACTIVE' ? (
                <EmptyState title="A deactivated key is not shared" description="No phone can be set up with it until its business is open again." />
              ) : (
                <EmptyState
                  title="A revoked key is not shared"
                  description="It cannot sign up a new install. Make a new key for this store if it needs one."
                />
              )}
            </SectionCard>
          )}
          <KeyFacts keyDetail={key} />
          {mayOpenInstalls ? <KeyInstalls keyId={key.id} /> : null}
          <RevokeKeyDialog target={revoking ? key : null} onClose={() => setRevoking(false)} />
        </>
      ) : null}
    </DetailPage>
  );
}

function noBusiness(k: KeyDetail): string {
  if (k.status === 'REVOKED') return '—';
  return k.user ? 'None yet: it waits for its owner’s next business' : 'None yet: the first store set up with it takes it';
}

function KeyFacts({ keyDetail: k }: { keyDetail: KeyDetail }) {
  return (
    <SectionCard title="This key">
      <Facts
        rows={[
          { label: 'Status', value: <KeyStatusBadge status={k.status} deactivated={k.business?.held} /> },
          ...(k.status === 'REVOKED'
            ? [{ label: 'Revoked on', value: `${formatDateTime(k.revokedAt)}${k.revokedReason ? ` · ${displayText(k.revokedReason)}` : ''}` }]
            : []),
          { label: 'Business', value: k.business ? <BusinessRefCell business={k.business} tab="key" /> : noBusiness(k) },
          { label: 'For', value: displayText(k.label) },
          { label: "Owner's phone", value: formatPhone(k.phone) },
          { label: 'Note', value: displayText(k.note) },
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

/** This key's installs only (the server filters by activationKeyId), with the list's states. */
function KeyInstalls({ keyId }: { keyId: string }) {
  const query = useInstalls({ activationKeyId: keyId, limit: 200 });
  const rows = query.data?.items ?? [];
  return (
    <SectionCard title="Installs on this key" flush>
      {query.isLoading ? (
        <LoadingState label="Loading installs…" />
      ) : query.isError ? (
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No installs yet" description="An install appears here after its first check-in with this key." />
      ) : (
        <InstallsTable installs={rows} />
      )}
    </SectionCard>
  );
}
