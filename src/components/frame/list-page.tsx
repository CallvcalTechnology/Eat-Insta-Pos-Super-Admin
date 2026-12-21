'use client';

/**
 * ListPage: the one frame every list page uses, as Callvcal super admin's DataTable page is built:
 *
 *   the top bar
 *   └ FilterBar               search on the left; Filters, then the page's actions, on the right
 *     └ one rounded card      the table, scrolling sideways inside it, then the pager
 *
 * Loading, error and empty states show in the same card, so the page keeps its shape. No page
 * builds its own card or toolbar. `bare` is for a list that is not a table (a feed, a log console):
 * same toolbar, same states, its own body.
 */

import * as React from 'react';
import { PageShell } from '@/components/shell/page-shell';
import { SkeletonTable } from '@/components/frame/skeletons';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { describeError } from '@/lib/describe-error';
import { cn } from '@/lib/utils';
import { FilterBar, type FilterGroup, type SearchBox } from './filter-bar';
import { Pagination, type PaginationProps } from './pagination';

export interface ListPageProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  /** Left out when the list has no search. */
  search?: SearchBox;
  filters?: FilterGroup[];
  query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  isEmpty: boolean;
  empty: { title: string; description?: string; action?: React.ReactNode };
  pagination?: PaginationProps;
  bare?: boolean;
  /** Figure tiles over the toolbar (Callvcal's ListHeaderBand). */
  band?: React.ReactNode;
  /** The table's column widths, to draw grey rows of its own shape while the first page loads. */
  skeleton?: number[];
  /** Beside the search, for a switch that drives the whole page. */
  beside?: React.ReactNode;
  children: React.ReactNode;
}

export function ListPage({ title, subtitle, actions, search, filters, query, isEmpty, empty, pagination, bare = false, band, skeleton, beside, children }: ListPageProps) {
  const state = query.isLoading ? (
    skeleton ? <SkeletonTable cols={skeleton} label={`Loading ${title.toLowerCase()}…`} /> : <LoadingState label={`Loading ${title.toLowerCase()}…`} />
  ) : query.isError ? (
    <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
  ) : isEmpty ? (
    <EmptyState title={empty.title} description={empty.description} action={empty.action} />
  ) : null;
  const pager = pagination && !state ? <Pagination {...pagination} /> : null;

  return (
    <PageShell variant="fill" title={title} subtitle={subtitle} bar={
        <>
          {band ? <div className="shrink-0 border-b border-border bg-surface px-4 py-3">{band}</div> : null}
          <FilterBar search={search} beside={beside} filters={filters} actions={actions} />
        </>
      }
    >
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4">
        <div
          data-frame="list-card"
          className={cn(state || !bare ? 'overflow-hidden rounded-[14px] border border-border bg-surface' : undefined)}
        >
          {state ?? children}
          {bare && pager ? <div className="mt-4 overflow-hidden rounded-[14px] border border-border bg-surface">{pager}</div> : pager}
        </div>
      </div>
    </PageShell>
  );
}
