'use client';

/**
 * The frame for one record's page (a store, a key, an install): the top bar, a
 * strip with the way back to its list and the page's actions, then cards
 * stacked 16px apart.
 *
 * Every page uses these three pieces; none builds its own card or heading.
 * While the record loads, or when it fails, the same card holds the state.
 */

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { SkeletonTabs } from '@/components/frame/skeletons';
import { PageBar } from '@/components/frame/filter-bar';
import { PageShell } from '@/components/shell/page-shell';
import { Card, CardBody, CardToolbar } from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { Tabs, type TabLink } from '@/components/ui/tabs';
import { describeError } from '@/lib/describe-error';
import { activeNavItem } from '@/lib/nav';
import { cn } from '@/lib/utils';

export function DetailPage({
  title,
  subtitle,
  actions,
  query,
  loadingLabel,
  skeleton,
  tabs,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  loadingLabel: string;
  /** Grey blocks in the page's own shape while it loads; its tab strip keeps its height too. */
  skeleton?: React.ReactNode;
  /** The record's own tabs, each with its own address. */
  tabs?: { label: string; links: readonly TabLink[] };
  children: React.ReactNode;
}) {
  const list = activeNavItem(usePathname());
  return (
    <PageShell
      title={title}
      subtitle={subtitle}
      bar={
        <>
          <PageBar>
            {list ? (
              <Link href={list.href} className="flex h-9 items-center gap-1.5 text-[13px] font-semibold text-fg-muted hover:text-fg">
                <ArrowLeft size={15} /> {list.label}
              </Link>
            ) : null}
            <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>
          </PageBar>
          {tabs && !query.isLoading && !query.isError ? (
            <div className="shrink-0 border-b border-border bg-surface px-4">
              <Tabs aria-label={tabs.label} tabs={tabs.links} />
            </div>
          ) : query.isLoading && skeleton ? (
            <SkeletonTabs />
          ) : null}
        </>
      }
    >
      {query.isLoading && skeleton ? (
        <div role="status" aria-label={loadingLabel} className="space-y-4">
          {skeleton}
        </div>
      ) : query.isLoading ? (
        <Card>
          <LoadingState label={loadingLabel} />
        </Card>
      ) : query.isError ? (
        <Card>
          <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
        </Card>
      ) : (
        <div className="space-y-4">{children}</div>
      )}
    </PageShell>
  );
}

/**
 * A titled card. `flush` hands the body to an edge-to-edge table or a state.
 * `tabs` (a store's Sales) sit in a strip under the toolbar, as section tabs
 * sit under pos-business's top bar (PageShell's `tabs`).
 */
export function SectionCard({
  title,
  actions,
  tabs,
  flush = false,
  className,
  children,
}: {
  title: string;
  actions?: React.ReactNode;
  tabs?: React.ReactNode;
  flush?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card data-section={title} className={cn('overflow-hidden', className)}>
      <CardToolbar>
        <h2 className="text-[14px] font-extrabold tracking-tight text-fg">{title}</h2>
        {actions ? <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div> : null}
      </CardToolbar>
      {tabs ? <div className="border-b border-border px-5">{tabs}</div> : null}
      {flush ? children : <CardBody>{children}</CardBody>}
    </Card>
  );
}

/** Label and value rows, the same on every record page. */
export function Facts({ rows }: { rows: ReadonlyArray<{ label: string; value: React.ReactNode; hint?: React.ReactNode }> }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[13rem_1fr]">
      {rows.map((r) => (
        <React.Fragment key={r.label}>
          <dt className="text-fg-muted">{r.label}</dt>
          <dd className="min-w-0 text-fg [overflow-wrap:anywhere]">
            {r.value}
            {r.hint ? <span className="ml-1.5 text-xs text-fg-subtle">{r.hint}</span> : null}
          </dd>
        </React.Fragment>
      ))}
    </dl>
  );
}
