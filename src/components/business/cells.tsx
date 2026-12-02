// How a business looks in every list and page: its name, owner, type and status. Written once, so
// All, Active and Deleted Business cannot disagree (Callvcal's tenantColumns).

import { Building2 } from 'lucide-react';
import { RecordLink } from '@/components/shell/record-link';
import { Badge } from '@/components/ui/badge';
import type { BusinessStatus, BusinessSummary } from '@/lib/api/types';
import { displayText, formatPhone } from '@/lib/format';

export function BusinessStatusBadge({ status }: { status: BusinessStatus }) {
  if (status === 'ACTIVE') return <Badge tone="success">Active</Badge>;
  if (status === 'TRIAL') return <Badge tone="info">Trial</Badge>;
  if (status === 'SUSPENDED') return <Badge tone="warning">Suspended</Badge>;
  return <Badge tone="neutral">Closed</Badge>;
}

export function BusinessCell({ business: b }: { business: { id: string; name: string; place?: string | null } }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
        <Building2 size={15} />
      </span>
      <div className="min-w-0">
        <RecordLink href={`/businesses/${b.id}`} className="block truncate font-bold">
          {displayText(b.name)}
        </RecordLink>
        {b.place !== undefined ? <p className="truncate text-[10.5px] text-fg-muted">{b.place ? displayText(b.place) : 'No outlet yet'}</p> : null}
        <p className="truncate font-mono text-[10px] text-fg-subtle">#{b.id.slice(-8)}</p>
      </div>
    </div>
  );
}

export function OwnerCell({ owner }: { owner: { name: string; email: string | null; phone: string | null; userId?: string } | null }) {
  if (!owner) return <span className="text-fg-muted">No owner</span>;
  return (
    <div className="min-w-0">
      {owner.userId ? (
        <RecordLink href={`/users/${owner.userId}`} className="block truncate font-semibold">
          {displayText(owner.name)}
        </RecordLink>
      ) : (
        <p className="truncate font-semibold">{displayText(owner.name)}</p>
      )}
      {owner.email ? <p className="truncate text-[10.5px] text-fg-muted">{displayText(owner.email)}</p> : null}
      {owner.phone ? <p className="truncate text-[10.5px] text-fg-muted">{formatPhone(owner.phone)}</p> : null}
    </div>
  );
}

export function TypeCell({ type }: { type: BusinessSummary['type'] }) {
  if (!type) return <span className="text-fg-muted">Not chosen</span>;
  return (
    <div className="min-w-0">
      <p className="truncate text-[12px] font-semibold">{type.category}</p>
      <p className="truncate text-[10.5px] text-fg-muted">{type.type}</p>
    </div>
  );
}
