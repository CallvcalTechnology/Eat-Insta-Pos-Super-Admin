// How a business looks in every list and page: its name, owner, type, status and where it was made.
// Written once, so All, Active and Deleted Business cannot disagree (Callvcal's tenantColumns).

import { Building2 } from 'lucide-react';
import { RecordLink } from '@/components/shell/record-link';
import { Badge } from '@/components/ui/badge';
import type { BusinessKind, BusinessStatus, BusinessSummary } from '@/lib/api/types';
import { businessName, KIND_LABEL } from '@/lib/business';
import { displayText, formatPhone } from '@/lib/format';

export function BusinessStatusBadge({ status }: { status: BusinessStatus }) {
  if (status === 'ACTIVE') return <Badge tone="success">Active</Badge>;
  if (status === 'TRIAL') return <Badge tone="info">Trial</Badge>;
  if (status === 'SUSPENDED') return <Badge tone="warning">Suspended</Badge>;
  return <Badge tone="neutral">Closed</Badge>;
}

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

/** The owner, or for an app business nobody has verified yet, its key and number to reach them by. One whose details were erased has none. */
export function OwnerCell({ business: b }: { business: Pick<BusinessSummary, 'kind' | 'owner' | 'activationKey' | 'contactPhone' | 'detailsErasedAt'> }) {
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
      <RecordLink href={`/users/${b.owner.userId}`} className="block truncate font-semibold">
        {displayText(b.owner.name)}
      </RecordLink>
      {b.owner.email ? <p className="truncate text-[10.5px] text-fg-muted">{displayText(b.owner.email)}</p> : null}
      {b.owner.phone ? <p className="truncate text-[10.5px] text-fg-muted">{formatPhone(b.owner.phone)}</p> : null}
    </div>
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
