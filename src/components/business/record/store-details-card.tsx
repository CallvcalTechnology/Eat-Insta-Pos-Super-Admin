'use client';

// What an app business tells its guests, as its owner filled it in on the phone (pos-backend D82): a description, the
// food it makes, when it is open, and its public photos.

import * as React from 'react';
import Image from 'next/image';
import { Facts, SectionCard } from '@/components/frame/detail-page';
import { OpenStateBadge } from '@/components/status/badges';
import { EmptyState } from '@/components/ui/states';
import { WEEKDAYS } from '@/lib/analytics/format';
import type { AppBusinessPart, StoreDay } from '@/lib/api/types';
import { displayText, formatClock } from '@/lib/format';

export function StoreDetailsCard({ app: s }: { app: AppBusinessPart }) {
  const cuisines = s.cuisines ?? [];
  const photos = s.photos ?? [];
  // As in the app: the times count only while the business opens by its main hours.
  const times = s.hours && (!s.hoursStatus || s.hoursStatus === 'mainHours') ? s.hours : null;
  const none = !s.description && cuisines.length === 0 && !s.hours && !s.hoursStatus && photos.length === 0;
  if (none) {
    return (
      <SectionCard title="Store details" flush>
        <EmptyState title="No store details" description="Its phone sends them once it has the new app and its owner has filled them in." />
      </SectionCard>
    );
  }
  return (
    <SectionCard title="Store details">
      <Facts
        rows={[
          { label: 'Description', value: displayText(s.description) },
          { label: 'Food types', value: cuisines.map((c) => displayText(c)).join(', ') || '—' },
          { label: 'Open or closed', value: s.hoursStatus ? <OpenStateBadge status={s.hoursStatus} /> : '—' },
          ...(times ? [{ label: 'Opening times', value: <OpeningTimes days={times} /> }] : []),
          { label: 'Photos', value: photos.length > 0 ? <Photos urls={photos} /> : 'None' },
        ]}
      />
    </SectionCard>
  );
}

/** Monday first. A day its owner closed may still hold the times it had. */
function OpeningTimes({ days }: { days: readonly StoreDay[] }) {
  return (
    <ul className="space-y-1">
      {days.map((d, i) => (
        <li key={i} className="flex gap-3">
          <span className="w-9 shrink-0 text-fg-muted">{WEEKDAYS[i]}</span>
          {d.closed || d.slots.length === 0 ? 'Closed' : d.slots.map(([from, to]) => `${formatClock(from)} – ${formatClock(to)}`).join(', ')}
        </li>
      ))}
    </ul>
  );
}

function Photos({ urls }: { urls: readonly string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {urls.map((url, i) => (
        <li key={url}>
          <Photo url={url} name={`Photo ${i + 1}`} />
        </li>
      ))}
    </ul>
  );
}

/** One size whatever it holds, so nothing moves when it loads. A picture that cannot be shown here still opens by its name. */
function Photo({ url, name }: { url: string; name: string }) {
  const [failed, setFailed] = React.useState(false);
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="flex size-16 items-center justify-center overflow-hidden rounded-[10px] border border-border bg-surface-sunken text-[11px] text-fg-muted hover:border-primary hover:text-primary"
    >
      {failed ? (
        name
      ) : (
        // As our server keeps it: this site runs no image service of its own.
        <Image src={url} alt={name} width={64} height={64} unoptimized className="size-full object-cover" onError={() => setFailed(true)} />
      )}
    </a>
  );
}
