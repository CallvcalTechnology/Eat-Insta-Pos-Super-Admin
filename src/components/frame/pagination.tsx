'use client';

// The console's one pager (Callvcal super admin's Pagination.jsx): the range on the left, rows per
// page and the four page buttons on the right.

import * as React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Select } from '@/components/ui/select';

export const PAGE_SIZES = [25, 50, 100, 200] as const;

export interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  onPage: (p: number) => void;
  /** Left out, the page size is fixed. */
  onLimit?: (limit: number) => void;
}

export function Pagination({ page, limit, total, onPage, onLimit }: PaginationProps) {
  if (total === 0) return null;
  const pages = Math.max(1, Math.ceil(total / limit));
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2 text-[11.5px] text-fg-muted first:border-t-0">
      <p className="tabular">
        {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-3">
        {onLimit ? (
          <div className="flex items-center gap-1.5">
            <span>Rows per page</span>
            <div className="w-[74px]">
              <Select
                size="sm"
                aria-label="Rows per page"
                value={String(limit)}
                onValueChange={(v) => onLimit(Number(v))}
                options={PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }))}
              />
            </div>
          </div>
        ) : null}
        <div className="flex items-center gap-1">
          <PagerButton label="First page" disabled={page <= 1} onClick={() => onPage(1)}>
            <ChevronsLeft size={14} />
          </PagerButton>
          <PagerButton label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <ChevronLeft size={14} />
          </PagerButton>
          <span className="tabular px-1.5 font-semibold text-fg">
            {page} / {pages}
          </span>
          <PagerButton label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}>
            <ChevronRight size={14} />
          </PagerButton>
          <PagerButton label="Last page" disabled={page >= pages} onClick={() => onPage(pages)}>
            <ChevronsRight size={14} />
          </PagerButton>
        </div>
      </div>
    </div>
  );
}

function PagerButton({ label, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="flex size-6 items-center justify-center rounded-[8px] border border-border text-fg hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
      {...props}
    >
      {children}
    </button>
  );
}
