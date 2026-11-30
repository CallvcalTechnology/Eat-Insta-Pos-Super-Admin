// From pos-business ee9e134 (src/components/menu/items-table.tsx, `Pagination`); keep in step.
// Moved out of the menu table, which the admin does not have, unchanged.

import * as React from 'react';
import { Button } from '@/components/ui/button';

export interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  onPage: (p: number) => void;
}

export function Pagination({ page, limit, total, onPage }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (total === 0) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
      <p className="text-xs text-fg-muted">
        <span className="tabular">
          {from}–{to}
        </span>{' '}
        of <span className="tabular">{total}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}
