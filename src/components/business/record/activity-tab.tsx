'use client';

// What our admins did to a business, and for an app business what its owner did on the phone.

import { ActivityList } from '@/components/admin/activity-list';
import { SectionCard } from '@/components/frame/detail-page';
import { Pagination } from '@/components/frame/pagination';
import { SkeletonTable } from '@/components/frame/skeletons';
import { useShell } from '@/components/shell/shell-context';
import { EventTable } from '@/components/subscriptions/event-table';
import { EmptyState, ErrorState } from '@/components/ui/states';
import type { BusinessDetail } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { useEvents } from '@/lib/hooks/events';
import { useListState } from '@/lib/hooks/list-state';

export function ActivityTab({ business: b }: { business: BusinessDetail }) {
  const mayEvents = useShell()?.me.permissions.includes('events') ?? false;
  return (
    <>
      <ActivityList items={b.activity} empty="What admins do to this business shows here." />
      {b.kind === 'APP' && mayEvents ? <AppEvents businessId={b.id} /> : null}
    </>
  );
}

function AppEvents({ businessId }: { businessId: string }) {
  const list = useListState();
  const query = useEvents({ businessId, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];
  return (
    <SectionCard title="In the app" flush>
      {query.isLoading ? (
        <SkeletonTable cols={[2, 3, 3, 4, 2]} rows={5} rowHeight={60} label="Loading events…" />
      ) : query.isError ? (
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No events yet" description="Plans opened, checkouts and payments on its phones show here." />
      ) : (
        <>
          <EventTable items={rows} />
          <Pagination {...list.pagination(query.data?.total ?? 0)} />
        </>
      )}
    </SectionCard>
  );
}
