// The counts an install reports, in a table cell: up to three `name value`
// pairs, sorted by name, then "+n more". The names are whatever the server
// sends (the app's list is open by design; a new count needs no change here).

import * as React from 'react';

export const COUNTS_SHOWN = 3;

/** Every count, sorted by name. Shared with the install page's Counts card. */
export function sortedCounts(counts: Record<string, number> | null | undefined): [string, number][] {
  return Object.entries(counts ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

export function CountsCell({ counts }: { counts: Record<string, number> | null | undefined }) {
  const all = sortedCounts(counts);
  if (all.length === 0) return <span className="text-fg-muted">—</span>;
  const shown = all.slice(0, COUNTS_SHOWN);
  const more = all.length - shown.length;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 text-xs">
      {shown.map(([name, value]) => (
        <span key={name} data-count className="whitespace-nowrap">
          <span className="text-fg-muted">{name}</span> <span className="tabular font-medium text-fg">{value}</span>
        </span>
      ))}
      {more > 0 ? <span className="whitespace-nowrap text-fg-subtle">+{more} more</span> : null}
    </span>
  );
}
