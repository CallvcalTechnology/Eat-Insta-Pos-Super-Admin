'use client';

// The search, page and page size of one list. Any change but the page returns to page 1.

import * as React from 'react';
import { useDebounced } from './debounce';

export function useListState(initialLimit = 50) {
  const [search, setSearchState] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [limit, setLimitState] = React.useState(initialLimit);
  const q = useDebounced(search).trim();

  const setSearch = React.useCallback((v: string) => {
    setSearchState(v);
    setPage(1);
  }, []);
  const setLimit = React.useCallback((v: number) => {
    setLimitState(v);
    setPage(1);
  }, []);
  /** Wraps a filter's setter. */
  const refilter = React.useCallback(
    <T,>(set: (v: T) => void) =>
      (v: string) => {
        set(v as T);
        setPage(1);
      },
    [],
  );

  return {
    search,
    setSearch,
    q: q || undefined,
    page,
    limit,
    refilter,
    pagination: (total: number) => ({ page, limit, total, onPage: setPage, onLimit: setLimit }),
  };
}
