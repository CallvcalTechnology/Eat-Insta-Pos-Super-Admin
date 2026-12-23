'use client';

// What is paid for one app business (pos-backend D81). A role with Subscriptions manages it here, as on
// the account's page; any other reads the plan only.

import { SectionCard } from '@/components/frame/detail-page';
import { useShell } from '@/components/shell/shell-context';
import { AccountPlan } from '@/components/subscriptions/account-plan';
import { PlanFacts } from '@/components/subscriptions/plan-text';
import { EmptyState } from '@/components/ui/states';
import type { BusinessDetail } from '@/lib/api/types';

export function SubscriptionTab({ business: b }: { business: BusinessDetail }) {
  const mayPlans = useShell()?.me.permissions.includes('subscriptions') ?? true;
  if (!b.owner || !b.subscription) {
    return (
      <SectionCard title="Subscription" flush>
        <EmptyState title="No owner yet" description="Plans are paid for by its owner, who shows here once somebody signs in on its phone." />
      </SectionCard>
    );
  }
  return mayPlans ? <AccountPlan userId={b.owner.userId} businessId={b.id} /> : <PlanFacts plan={b.subscription} />;
}
