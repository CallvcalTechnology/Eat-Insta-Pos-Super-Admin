'use client';

/**
 * ListPage: the one frame every list page uses (stores, installs and activation keys).
 *
 * It is pos-business's Menu page frame (src/app/(app)/menu/page.tsx at
 * ee9e134, lines 128–216), built from the same copied pieces so the two apps
 * cannot drift apart:
 *
 *   PageShell variant="fill"            the top bar and the one region below it
 *   └ Card, full height                 the same card as Menu's items card
 *     ├ CardToolbar                     Menu's toolbar row: search first, filters last
 *     └ Loading / Error / Empty state,  in the same card, so it keeps its shape
 *       or the table, scrolling inside, then the pagination footer
 *
 * No page builds its own card or toolbar. What Menu has and a list page does
 * not is the category rail (a second card to the left) and the section tabs
 * under the top bar; neither exists in the admin.
 */

import * as React from 'react';
import { Search } from 'lucide-react';
import { PageShell } from '@/components/shell/page-shell';
import { Card, CardToolbar } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { describeError } from '@/lib/describe-error';
import { Pagination, type PaginationProps } from './pagination';

export interface ListPageProps {
  title: string;
  subtitle?: string;
  /** Top-bar actions, right of the title (as Menu's "Add item"). */
  actions?: React.ReactNode;
  search: { value: string; onChange: (value: string) => void; placeholder: string; label: string };
  /** Right of the search, last in the toolbar (as Menu's Active | Archived). */
  filters?: React.ReactNode;
  query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  isEmpty: boolean;
  empty: { title: string; description?: string; action?: React.ReactNode };
  /** Menu's footer: "1–50 of 120", Previous, Next. Hidden when nothing is listed. */
  pagination?: PaginationProps;
  children: React.ReactNode;
}

export function ListPage({
  title,
  subtitle,
  actions,
  search,
  filters,
  query,
  isEmpty,
  empty,
  pagination,
  children,
}: ListPageProps) {
  return (
    <PageShell variant="fill" title={title} subtitle={subtitle} actions={actions}>
      {/* Menu's card sits in a full-height grid cell; `flex-1` gives this one
          the same full height without the grid it no longer needs. */}
      <Card data-frame="list-card" className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* One toolbar. Search left, filters right. Nothing else competes. */}
        <CardToolbar data-frame="list-toolbar" className="shrink-0">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
            <Input
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
              placeholder={search.placeholder}
              aria-label={search.label}
              className="pl-8"
            />
          </div>
          {filters}
        </CardToolbar>

        {query.isLoading ? (
          <LoadingState label={`Loading ${title.toLowerCase()}…`} />
        ) : query.isError ? (
          <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
        ) : isEmpty ? (
          <EmptyState title={empty.title} description={empty.description} action={empty.action} />
        ) : (
          <>
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">{children}</div>
            {pagination ? (
              <div className="shrink-0">
                <Pagination {...pagination} />
              </div>
            ) : null}
          </>
        )}
      </Card>
    </PageShell>
  );
}
