// What is paid, in one line or as facts, for whoever may not manage plans and for lists: a business's own
// plan, or an account's (pos-backend users.service.ts `AccountPlan`).

import { Facts, SectionCard } from '@/components/frame/detail-page';
import { Badge } from '@/components/ui/badge';
import type { AccountPlanView } from '@/lib/api/types';
import { displayText, formatDate } from '@/lib/format';

const STATUS: Record<AccountPlanView['status'], { label: string; tone: 'success' | 'warning' | 'neutral' | 'info' }> = {
  ACTIVE: { label: 'Active', tone: 'success' },
  EXPIRED: { label: 'Expired', tone: 'warning' },
  NONE: { label: 'No plan', tone: 'neutral' },
  MANUAL: { label: 'Manual billing', tone: 'info' },
};

/** An active plan without an end was bought for life. */
const until = (p: AccountPlanView): string => (p.endsAt ? formatDate(p.endsAt) : p.status === 'ACTIVE' ? 'For life' : '—');

function PlanStatusBadge({ status }: { status: AccountPlanView['status'] }) {
  return <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>;
}

export function PlanText({ plan: p }: { plan: AccountPlanView }) {
  if (p.status === 'NONE') return STATUS.NONE.label;
  if (p.status === 'MANUAL') return <PlanStatusBadge status="MANUAL" />;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      {displayText(p.planName)}
      <PlanStatusBadge status={p.status} />
      <span className="text-xs text-fg-muted">{p.endsAt ? `until ${until(p)}` : 'for life'}</span>
    </span>
  );
}

export function PlanFacts({ plan: p }: { plan: AccountPlanView }) {
  return (
    <SectionCard title="Subscription">
      <Facts
        rows={[
          { label: 'Status', value: <PlanStatusBadge status={p.status} /> },
          { label: 'Plan', value: displayText(p.planName) },
          { label: 'Paid until', value: until(p) },
        ]}
      />
    </SectionCard>
  );
}
