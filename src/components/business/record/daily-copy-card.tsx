'use client';

// An app business's daily copy (pos-backend D82): whether it is saved here, since when and by which phone, and how
// much of it there is. Never a row of it: what a shop saved goes back to its owner only. While Admin Settings says
// "Chosen shops" we open it to one shop at a time here, and we erase it when its owner asks us to.

import * as React from 'react';
import { CloudOff, CloudUpload, Eraser } from 'lucide-react';
import { Note } from '@/components/admin/chips';
import { Facts, SectionCard } from '@/components/frame/detail-page';
import { versionText } from '@/components/installs/installs-table';
import { RecordLink } from '@/components/shell/record-link';
import { useMayChange } from '@/components/shell/shell-context';
import { CopyStateBadge } from '@/components/status/badges';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import type { AppBusinessPart, BusinessDetail, CopyDetail } from '@/lib/api/types';
import { isHeld } from '@/lib/business';
import { copyState } from '@/lib/daily-copy';
import { displayText, formatBusinessDate, formatCount, formatDateTime } from '@/lib/format';
import { useEraseSavedData, useSetDataCopy } from '@/lib/hooks/business-management';

type Held = NonNullable<CopyDetail['held']>;

export function DailyCopyCard({ business: b, app }: { business: BusinessDetail; app: AppBusinessPart }) {
  const c = app.dataCopy;
  const mayChange = useMayChange();
  const setOpen = useSetDataCopy(b.id);
  const erase = useEraseSavedData(b.id);
  const [asking, setAsking] = React.useState(false);
  return (
    <SectionCard
      title="Daily copy"
      actions={
        mayChange && c.mode === 'CHOSEN' ? (
          <Button size="sm" loading={setOpen.isPending} onClick={() => setOpen.mutate(!c.chosen)}>
            {c.chosen ? <CloudOff /> : <CloudUpload />} {c.chosen ? 'Close for this shop' : 'Open for this shop'}
          </Button>
        ) : null
      }
    >
      <Warnings copy={c} />
      <Facts
        rows={[
          { label: 'State', value: <CopyStateBadge copy={c} />, hint: reason(b, c) },
          { label: 'Last saved', value: c.savedAt ? formatDateTime(c.savedAt) : 'Not yet' },
          {
            label: 'Everything up to',
            value: formatBusinessDate(c.held?.throughDay),
            hint: c.held?.throughDay ? 'business day' : undefined,
          },
          { label: 'Phone that saves', ...phone(app, c.held) },
          {
            label: 'Owner’s answer',
            value: c.answer ? `${c.answer === 'YES' ? 'Yes' : 'No'}, ${formatDateTime(c.answeredAt)}` : 'None yet',
          },
          ...(c.erasedAt ? [{ label: 'Erased on', value: formatDateTime(c.erasedAt), hint: 'only a yes given after it counts' }] : []),
          // Last and quiet: it is for an owner's request, and cannot be undone.
          ...(c.held && mayChange
            ? [
                {
                  label: 'On an owner’s request',
                  value: (
                    <Button size="sm" onClick={() => setAsking(true)}>
                      <Eraser /> Erase saved data
                    </Button>
                  ),
                },
              ]
            : []),
        ]}
      />
      {c.held ? <Numbers held={c.held} /> : null}
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Erase saved data?"
        description={
          <div className="space-y-2">
            <p>
              Only when its owner asked us to. Everything of its daily copy is deleted for good: the menu, customers, staff, suppliers, stock, orders and bills saved
              here.
            </p>
            <p>This cannot be undone. The phone keeps its own records, and saves here again only after the owner says yes again on the phone.</p>
            <p>Its cloud backups go with &ldquo;Erase business details&rdquo;, and its sales are erased on the Sales tab.</p>
          </div>
        }
        confirmLabel="Erase saved data"
        tone="danger"
        loading={erase.isPending}
        onConfirm={() => erase.mutate(undefined, { onSuccess: () => setAsking(false) })}
      />
    </SectionCard>
  );
}

/** Why it stands there, where the badge alone does not say. */
function reason(b: BusinessDetail, c: CopyDetail): string | undefined {
  switch (copyState(c)) {
    case 'CLOSED':
      if (isHeld(b)) return 'a suspended or closed business saves nothing';
      return c.mode === 'OFF' ? 'it is Off for every shop, in Admin Settings' : 'only chosen shops may save, and this is not one of them';
    case 'NO':
      return 'they can still say yes on the phone';
    case 'NOT_ASKED':
      return 'the app asks on the phone, and saves nothing without a yes';
    case 'NOT_SAVED':
      return 'the owner said yes; its phone starts by itself';
    case 'FIRST_COPY':
      return 'its phone sends the rest by itself';
    case 'SAVED':
      return undefined;
  }
}

function phone(app: AppBusinessPart, held: Held | null): { value: React.ReactNode; hint?: string } {
  if (!held) return { value: '—' };
  // Named as on the Devices tab; the list there holds the latest 50 only.
  const model = app.deviceList.find((d) => d.id === held.installId)?.deviceModel;
  return {
    value: <RecordLink href={`/installs/${held.installId}`}>Phone {displayText(held.devicePrefix)}</RecordLink>,
    hint: [model ? displayText(model) : null, `app ${versionText(held)}`].filter(Boolean).join(' · '),
  };
}

function Warnings({ copy: c }: { copy: CopyDetail }) {
  const skipped = c.held?.skipped ?? 0;
  const lines = [
    c.warning === 'LATE' ? 'Its phones are in use, but nothing was saved for 3 days. Ask the owner to open the app on the phone that saves, with the internet on.' : null,
    c.warning === 'SHORT'
      ? 'Some records are missing on our side, though the phone sent them again. It tries once more every week. If this line stays, ask your developer to look.'
      : null,
    skipped === 1 ? '1 record could not be read when it came, so it is not in the copy.' : null,
    skipped > 1 ? `${formatCount(skipped)} records could not be read when they came, so they are not in the copy.` : null,
  ].filter((line) => line !== null);
  if (lines.length === 0) return null;
  return (
    <div className="mb-4 space-y-2">
      {lines.map((line) => (
        <Note key={line} tone="warning">
          {line}
        </Note>
      ))}
    </div>
  );
}

/** What it holds, by the phone's own tables (contract/essential-data.json), in the app's words for them. */
const LISTS: ReadonlyArray<{ label: string; table: string }> = [
  { label: 'Menu items', table: 'items' },
  { label: 'Customers', table: 'customers' },
  { label: 'Team members', table: 'team_members' },
  { label: 'Suppliers', table: 'suppliers' },
  { label: 'Materials', table: 'stock_items' },
];

function Numbers({ held }: { held: Held }) {
  const rows = [
    ...LISTS.map(({ label, table }) => ({ label, n: held.counts[table] ?? 0 })),
    { label: 'Orders', n: held.orders },
    { label: 'Bills', n: held.bills },
    { label: 'Current stock of materials', n: held.stockItems },
  ];
  return (
    <>
      <Table className="mt-4">
        <THead>
          <tr>
            <TH>Saved here</TH>
            <TH align="right">Records</TH>
          </tr>
        </THead>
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
      <p className="mt-3 text-xs text-fg-subtle">Records removed on the phone are counted too.</p>
    </>
  );
}
