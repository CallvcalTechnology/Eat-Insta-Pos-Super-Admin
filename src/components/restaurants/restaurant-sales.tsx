'use client';

/**
 * A store's Sales (EATINSTA_M2A_INSIGHTS_PLAN W2, M2a-R36): the same analytics
 * Eatinsta Insights shows the owner, drawn by Insights' own section components
 * (copied verbatim) from the platform route's answer.
 *
 *   SectionCard "Sales"                         PeriodPicker on the right
 *   ├ Tabs: Overview · Items · … · Tax          one link each, so the URL keeps them
 *   └ the section's component                   or, in the same card, its state
 *
 * The frame differs from Insights only where it must: Insights gives each
 * section a page in its rail; here they are tabs inside the store's card.
 * The section and the period live in the URL (`?section=…&period=…`), never in
 * storage, so a link to a store's Sales opens the same view.
 */

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PeriodPicker } from '@/components/analytics/period-picker';
import { AdjustmentsSection } from '@/components/analytics/sections/adjustments';
import { ItemsSection } from '@/components/analytics/sections/items';
import { OrdersSection } from '@/components/analytics/sections/orders';
import { OverviewSection } from '@/components/analytics/sections/overview';
import { PaymentsSection } from '@/components/analytics/sections/payments';
import { StaffSection } from '@/components/analytics/sections/staff';
import { TaxSection } from '@/components/analytics/sections/tax';
import { SectionCard } from '@/components/frame/detail-page';
import { CardBody } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Tabs } from '@/components/ui/tabs';
import { readPeriod, type Period } from '@/lib/analytics/period';
import { SECTIONS, type Section, type SectionAnswer } from '@/lib/analytics/types';
import type { RestaurantDetail } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { useRestaurantSales } from '@/lib/hooks/restaurant-sales';

/** The tabs, in Insights' rail order and with its words. */
export const SALES_SECTIONS: readonly { value: Section; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'items', label: 'Items' },
  { value: 'payments', label: 'Payments' },
  { value: 'orders', label: 'Orders' },
  { value: 'staff', label: 'Staff' },
  { value: 'adjustments', label: 'Discounts & voids' },
  { value: 'tax', label: 'Tax' },
];

export const DEFAULT_SECTION: Section = 'overview';

/** The URL's `?section=` when it names one, else Overview. Anything else is ignored, never sent. */
export function readSection(value: string | null | undefined): Section {
  return (SECTIONS as readonly string[]).includes(value ?? '') ? (value as Section) : DEFAULT_SECTION;
}

// Insights' words for a store with nothing uploaded yet (its AnalyticsPage).
export const WAITING_TITLE = 'Waiting for the first upload';
export const WAITING_DESCRIPTION = 'Sales appear here a few minutes after the phone is online.';

const RENDER: { [S in Section]: (answer: SectionAnswer<S>) => React.ReactNode } = {
  overview: (a) => <OverviewSection answer={a} />,
  items: (a) => <ItemsSection answer={a} />,
  payments: (a) => <PaymentsSection answer={a} />,
  orders: (a) => <OrdersSection answer={a} />,
  staff: (a) => <StaffSection answer={a} />,
  adjustments: (a) => <AdjustmentsSection answer={a} />,
  tax: (a) => <TaxSection answer={a} />,
};

function renderSection<S extends Section>(section: S, answer: SectionAnswer<S>): React.ReactNode {
  return (RENDER[section] as (a: SectionAnswer<S>) => React.ReactNode)(answer);
}

/** The section and the period, read from and written to the URL. */
function useSalesView() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const section = readSection(params.get('section'));
  const period = readPeriod(params.get('period'));

  const hrefFor = React.useCallback(
    (next: { section?: Section; period?: Period }) => {
      const query = new URLSearchParams(params.toString());
      query.set('section', next.section ?? section);
      query.set('period', next.period ?? period);
      return `${pathname}?${query.toString()}`;
    },
    [params, pathname, section, period],
  );

  const setPeriod = React.useCallback(
    (next: Period) => router.replace(hrefFor({ period: next }), { scroll: false }),
    [router, hrefFor],
  );

  return { section, period, hrefFor, setPeriod };
}

export function RestaurantSales({ store }: { store: Pick<RestaurantDetail, 'id' | 'status'> }) {
  const erased = store.status === 'ERASED';
  const { section, period, hrefFor, setPeriod } = useSalesView();
  const query = useRestaurantSales(store.id, section, period, !erased);
  const label = SALES_SECTIONS.find((s) => s.value === section)!.label;

  if (erased) {
    return (
      <SectionCard title="Sales" flush>
        <EmptyState title="Sales erased" description="Eatinsta holds none of this business's sales." />
      </SectionCard>
    );
  }

  let body: React.ReactNode;
  if (query.isPending) {
    body = <LoadingState label={`Loading ${label.toLowerCase()}…`} />;
  } else if (query.isError) {
    body = <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />;
  } else if (query.data.restaurant.dataTo === null) {
    body = <EmptyState title={WAITING_TITLE} description={WAITING_DESCRIPTION} />;
  } else {
    body = (
      <CardBody>
        <div data-frame="analytics-body" className="space-y-4">
          {renderSection(section, query.data)}
        </div>
      </CardBody>
    );
  }

  return (
    <SectionCard
      title="Sales"
      flush
      actions={<PeriodPicker value={period} onChange={setPeriod} />}
      tabs={
        <Tabs
          aria-label="Sales sections"
          tabs={SALES_SECTIONS.map((s) => ({ href: hrefFor({ section: s.value }), label: s.label, active: s.value === section }))}
        />
      }
    >
      {body}
    </SectionCard>
  );
}
