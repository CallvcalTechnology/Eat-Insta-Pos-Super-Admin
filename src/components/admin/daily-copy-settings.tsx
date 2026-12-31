'use client';

// Admin Settings → Daily copy (pos-backend D82): which app shops may save their data here, and how often a phone does.
// Opening it saves nothing by itself: the app asks each owner first. One shop is opened on its own page, under Saved
// data, while only chosen shops may save.

import * as React from 'react';
import { CloudUpload, Save } from 'lucide-react';
import { Note } from '@/components/admin/chips';
import { Panel } from '@/components/admin/panel';
import { Facts } from '@/components/frame/detail-page';
import { RecordLink } from '@/components/shell/record-link';
import { useMayChange } from '@/components/shell/shell-context';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/states';
import { plural } from '@/lib/analytics/format';
import type { DataCopyMode, DataCopySettings, DataCopySettingsChange } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { formatCount } from '@/lib/format';
import { useDataCopySettings, useSaveDataCopySettings } from '@/lib/hooks/admin-management';

const MODES: ReadonlyArray<{ value: DataCopyMode; label: string }> = [
  { value: 'OFF', label: 'Off' },
  { value: 'CHOSEN', label: 'Chosen shops' },
  { value: 'ALL', label: 'All shops' },
];
const MODE_HINT: Record<DataCopyMode, string> = {
  OFF: 'Nothing is saved. What was saved before stays.',
  CHOSEN: 'Only shops you open on their page, under Saved data.',
  ALL: 'Every active app shop, once its owner says yes.',
};

const HOURS = [24, 12, 8, 6, 4];
/** How many "Back up now" a shop may do each day; 0 turns it off. */
const MANUAL_DAY = [0, 1, 2, 3, 5, 10];
const manualOptions = (saved: number) =>
  [...new Set([...MANUAL_DAY, saved])].sort((a, b) => a - b).map((n) => ({ value: String(n), label: n === 0 ? 'Off' : `${n} a day` }));
/** The usual choices, and the saved one when it is another (the server takes 4 to 168). */
const hourOptions = (saved: number) =>
  [...new Set([...HOURS, saved])].sort((a, b) => b - a).map((h) => ({ value: String(h), label: `Every ${h} hours` }));

export function DailyCopyPanel() {
  const query = useDataCopySettings();
  return (
    <Panel icon={CloudUpload} title="Daily copy" subtitle="Each shop’s phone saves its essential data here, once its owner has said yes.">
      {query.isError ? (
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <DailyCopyForm saved={query.data ?? null} />
      )}
    </Panel>
  );
}

/** `saved` is null while it loads: the same rows, with grey blocks where the values go. */
function DailyCopyForm({ saved }: { saved: DataCopySettings | null }) {
  const mayChange = useMayChange();
  const save = useSaveDataCopySettings();
  const [draft, setDraft] = React.useState<DataCopySettingsChange>({});
  const [asking, setAsking] = React.useState(false);
  const mode = draft.mode ?? saved?.mode ?? 'OFF';
  const everyHours = draft.everyHours ?? saved?.everyHours ?? 24;
  const manualPerDay = draft.manualBackupsPerDay ?? saved?.manualBackupsPerDay ?? 3;
  const change: DataCopySettingsChange = {
    ...(saved && mode !== saved.mode ? { mode } : {}),
    ...(saved && everyHours !== saved.everyHours ? { everyHours } : {}),
    ...(saved && manualPerDay !== saved.manualBackupsPerDay ? { manualBackupsPerDay: manualPerDay } : {}),
  };
  const send = () =>
    save.mutate(change, {
      onSuccess: () => {
        setDraft({});
        setAsking(false);
      },
    });
  const count = (n: number | undefined) => (n === undefined ? <Skeleton className="h-5 w-10" /> : <span className="tabular">{formatCount(n)}</span>);

  return (
    <>
      {saved && !saved.available ? (
        <Note tone="warning" className="mb-4">
          This server has no “Daily copy key” yet. It locks the PINs of each shop’s team, so without it nothing can be saved and this must stay Off. Set the key in{' '}
          <RecordLink href="/server-settings" className="font-semibold">
            Server Settings
          </RecordLink>
          , under Security.
        </Note>
      ) : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Who may save" htmlFor="copy-mode" hint={saved ? MODE_HINT[mode] : '\u00a0'}>
          {saved ? (
            <Select
              id="copy-mode"
              value={mode}
              disabled={!mayChange}
              onValueChange={(v) => setDraft((d) => ({ ...d, mode: v as DataCopyMode }))}
              options={MODES.map((m) => ({ ...m, disabled: !saved.available && m.value !== 'OFF' }))}
            />
          ) : (
            <Skeleton className="h-9 w-full" />
          )}
        </Field>
        <Field label="How often a phone saves" htmlFor="copy-hours" hint="A phone hears of a change at its next check-in.">
          {saved ? (
            <Select
              id="copy-hours"
              value={String(everyHours)}
              disabled={!mayChange}
              onValueChange={(v) => setDraft((d) => ({ ...d, everyHours: Number(v) }))}
              options={hourOptions(saved.everyHours)}
            />
          ) : (
            <Skeleton className="h-9 w-full" />
          )}
        </Field>
      </div>
      <div className="mt-4">
        <Field label="Back up now, a shop a day" htmlFor="copy-manual" hint="How many times an owner may back up by hand each day. The automatic daily copy is not counted.">
          {saved ? (
            <Select
              id="copy-manual"
              value={String(manualPerDay)}
              disabled={!mayChange}
              onValueChange={(v) => setDraft((d) => ({ ...d, manualBackupsPerDay: Number(v) }))}
              options={manualOptions(saved.manualBackupsPerDay)}
            />
          ) : (
            <Skeleton className="h-9 w-full" />
          )}
        </Field>
      </div>
      <div className="mt-5">
        <Facts
          rows={[
            { label: 'Active app shops', value: count(saved?.shops.all) },
            { label: 'Opened one by one', value: count(saved?.shops.chosen) },
            { label: 'Owners who said yes', value: count(saved?.shops.yes) },
            { label: 'Owners who said no', value: count(saved?.shops.no) },
            { label: 'Shops with saved data', value: count(saved?.shops.saved) },
          ]}
        />
      </div>
      {mayChange ? (
        <div className="mt-4 flex justify-end">
          <Button
            variant="primary"
            disabled={Object.keys(change).length === 0}
            loading={save.isPending}
            onClick={() => (change.mode === 'ALL' ? setAsking(true) : send())}
          >
            <Save /> Save changes
          </Button>
        </div>
      ) : null}
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Open the daily copy to all shops?"
        description={
          <div className="space-y-2">
            <p>It opens to {plural(saved?.shops.all ?? 0, 'active app shop', 'active app shops')}, and to every new one.</p>
            <p>Their owners are asked on their phone first. Nothing is saved without their yes.</p>
          </div>
        }
        confirmLabel="Open to all shops"
        loading={save.isPending}
        onConfirm={send}
      />
    </>
  );
}
