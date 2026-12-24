// How a business looks in every list and page: its name, owner, type, status and where it was made.
// Written once, so All, Active and Deleted Business cannot disagree (Callvcal's tenantColumns).

import { Building2 } from 'lucide-react';
import { RecordLink } from '@/components/shell/record-link';
import { CopyWarningBadge } from '@/components/status/badges';
import { Badge } from '@/components/ui/badge';
import type { BusinessKind, BusinessRef, BusinessStatus, BusinessStatusFilter, BusinessSummary } from '@/lib/api/types';
import { businessName, KIND_LABEL } from '@/lib/business';
import { notSavedText } from '@/lib/daily-copy';
import { displayText, formatPhone, relativeTime } from '@/lib/format';

const STATE: Record<BusinessStatusFilter, { label: string; tone: 'success' | 'info' | 'warning' | 'neutral' }> = {
  ACTIVE: { label: 'Active', tone: 'success' },
  NOT_STARTED: { label: 'Not started', tone: 'neutral' },
  TRIAL: { label: 'Trial', tone: 'info' },
  SUSPENDED: { label: 'Suspended', tone: 'warning' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
};
const stateOf = (status: BusinessStatus, notStarted: boolean) => STATE[status === 'ACTIVE' && notStarted ? 'NOT_STARTED' : status];

/** `notStarted`: our admin made it and no phone has used its key yet. */
export function BusinessStatusBadge({ status, notStarted = false }: { status: BusinessStatus; notStarted?: boolean }) {
  const { label, tone } = stateOf(status, notStarted);
  return <Badge tone={tone}>{label}</Badge>;
}

/** Its state in a word, or null while it is simply active. */
export const unusualState = (b: Pick<BusinessSummary, 'status' | 'notStarted'>): string | null =>
  b.status === 'ACTIVE' && !b.notStarted ? null : stateOf(b.status, b.notStarted).label;

export function KindBadge({ kind }: { kind: BusinessKind }) {
  return (
    <Badge tone={kind === 'APP' ? 'info' : 'neutral'} title={kind === 'APP' ? 'Made in the Eatinsta IQ app' : 'Made on business.eatinsta.com'}>
      {KIND_LABEL[kind]}
    </Badge>
  );
}

export function BusinessCell({ business: b }: { business: Pick<BusinessSummary, 'id' | 'name' | 'place' | 'businessKey'> }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
        <Building2 size={15} />
      </span>
      <div className="min-w-0">
        <RecordLink href={`/businesses/${b.id}`} className="block truncate font-bold">
          {businessName(b)}
        </RecordLink>
        <p className="truncate text-[10.5px] text-fg-muted">{b.place ? displayText(b.place) : 'No address yet'}</p>
        <p className="truncate font-mono text-[10px] text-fg-subtle">{b.businessKey ?? `#${b.id.slice(-8)}`}</p>
      </div>
    </div>
  );
}

/** A business named in another record's table, opening on the tab that matters there. Null: a payment for the one they set up next. */
export function BusinessRefCell({ business: b, tab }: { business: (Omit<BusinessRef, 'businessKey'> & { businessKey: string | null }) | null; tab?: string }) {
  if (!b) return <span className="whitespace-nowrap text-fg-muted">Their next business</span>;
  return (
    <>
      <RecordLink href={`/businesses/${b.id}${tab ? `?tab=${tab}` : ''}`} className="block truncate font-semibold">
        {businessName(b)}
      </RecordLink>
      {b.businessKey ? <span className="font-mono text-[10.5px] text-fg-subtle">{b.businessKey}</span> : null}
    </>
  );
}

/** The owner, "Not verified" until they sign in on it; for an app business without one, its key and number to reach them by. One whose details were erased has none. */
export function OwnerCell({ business: b }: { business: Pick<BusinessSummary, 'kind' | 'owner' | 'ownerVerified' | 'activationKey' | 'contactPhone' | 'detailsErasedAt'> }) {
  if (!b.owner && b.kind === 'WEB') return <span className="text-fg-muted">No owner</span>;
  if (!b.owner && b.detailsErasedAt) return <span className="text-fg-muted">Details erased</span>;
  if (!b.owner) {
    return (
      <div className="min-w-0">
        <Badge tone="neutral">Not verified</Badge>
        {b.activationKey ? <p className="mt-0.5 truncate font-mono text-[10.5px] text-fg-muted">{b.activationKey.shortName}</p> : null}
        {b.contactPhone ? <p className="truncate text-[10.5px] text-fg-muted">{formatPhone(b.contactPhone)}</p> : null}
      </div>
    );
  }
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5">
        <RecordLink href={`/users/${b.owner.userId}`} className="truncate font-semibold">
          {displayText(b.owner.name)}
        </RecordLink>
        {b.ownerVerified ? null : (
          // Inside the name's own line, so the row stays as tall as the others.
          <Badge tone="neutral" className="-my-1 shrink-0">
            Not verified
          </Badge>
        )}
      </div>
      {b.owner.email ? <p className="truncate text-[10.5px] text-fg-muted">{displayText(b.owner.email)}</p> : null}
      {b.owner.phone ? <p className="truncate text-[10.5px] text-fg-muted">{formatPhone(b.owner.phone)}</p> : null}
    </div>
  );
}

/** When its daily copy was last saved, or why it is not; a web business has none. */
export function SavedDataCell({ copy: c }: { copy: BusinessSummary['dataCopy'] }) {
  if (!c) return <>—</>;
  return (
    <>
      <span className="block">{c.savedAt ? relativeTime(c.savedAt) : notSavedText(c.answer)}</span>
      {/* Saved before its owner said no: the time alone would read as if it went on. */}
      {c.savedAt && c.answer === 'NO' ? <span className="block text-[10.5px]">{notSavedText(c.answer)}</span> : null}
      <CopyWarningBadge warning={c.warning} />
    </>
  );
}

export function TypeCell({ type }: { type: BusinessSummary['type'] }) {
  if (!type) return <span className="text-fg-muted">Not chosen</span>;
  return (
    <div className="min-w-0">
      <p className="truncate text-[12px] font-semibold">{displayText(type.category)}</p>
      <p className="truncate text-[10.5px] text-fg-muted">{displayText(type.type)}</p>
    </div>
  );
}
