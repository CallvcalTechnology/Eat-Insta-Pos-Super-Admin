// How much of an app business's daily copy we hold (pos-backend D82), in numbers. Never a row of it: what a shop saved
// goes back to its owner only. A card of its own, and the last: it comes only when something is held, and moves nothing.

import { SectionCard } from '@/components/frame/detail-page';
import { Table, TD, TR } from '@/components/ui/table';
import type { CopyDetail } from '@/lib/api/types';
import { formatCount } from '@/lib/format';

/** By the phone's own tables (contract/essential-data.json), in the app's words for them. */
const LISTS: ReadonlyArray<{ label: string; table: string }> = [
  { label: 'Menu items', table: 'items' },
  { label: 'Customers', table: 'customers' },
  { label: 'Team members', table: 'team_members' },
  { label: 'Suppliers', table: 'suppliers' },
  { label: 'Materials', table: 'stock_items' },
];

export function SavedHereCard({ held }: { held: NonNullable<CopyDetail['held']> }) {
  const rows = [
    ...LISTS.map(({ label, table }) => ({ label, n: held.counts[table] ?? 0 })),
    { label: 'Orders', n: held.orders },
    { label: 'Bills', n: held.bills },
    { label: 'Current stock of materials', n: held.stockItems },
  ];
  return (
    <SectionCard title="Saved here" flush>
      <Table>
        <tbody>
          {rows.map((r) => (
            <TR key={r.label}>
              <TD>{r.label}</TD>
              <TD align="right" className="tabular">
                {formatCount(r.n)}
              </TD>
            </TR>
          ))}
        </tbody>
      </Table>
      <p className="border-t border-border px-4 py-3 text-xs text-fg-subtle">Records removed on the phone are counted too.</p>
    </SectionCard>
  );
}
