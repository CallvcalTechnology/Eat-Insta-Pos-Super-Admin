'use client';

// Program settings: the influencer programme's terms, in Admin Settings' frame. A change applies to
// what is made from then on: a code keeps the discount it was made with, a sale keeps its
// commission rate, GST and hold.

import * as React from 'react';
import { Link2, Percent, Receipt, Save, Smartphone, Ticket } from 'lucide-react';
import { AppLinksPanel } from '@/components/marketing/app-links-panel';
import { Panel, PanelPage } from '@/components/admin/panel';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/states';
import type { ProgramChange, ProgramSettings } from '@/lib/api/types';
import { describeError, formErrors } from '@/lib/describe-error';
import { useProgram, useSaveProgram } from '@/lib/hooks/marketing';
import { fromPaise, toNumber, toPaise } from '@/lib/marketing';

const TABS = [
  { id: 'codes', label: 'Codes', icon: Ticket },
  { id: 'commission', label: 'Commission', icon: Percent },
  { id: 'tax', label: 'Tax', icon: Receipt },
  { id: 'apps', label: 'Apps', icon: Smartphone },
  { id: 'links', label: 'Kit and old link', icon: Link2 },
];

type Key = keyof Omit<ProgramSettings, 'updatedAt'>;
interface Box {
  key: Key;
  label: string;
  hint: string;
  kind: 'percent' | 'whole' | 'rupees' | 'url';
}

const PANELS: Record<string, { title: string; subtitle: string; icon: typeof Ticket; boxes: Box[] }> = {
  codes: {
    title: 'Codes',
    subtitle: 'What buyers get. New codes take these; existing codes keep theirs.',
    icon: Ticket,
    boxes: [
      { key: 'flashDiscountPercent', label: 'Launch code discount %', hint: 'FLASH30 in the plan.', kind: 'percent' },
      { key: 'flashHours', label: 'Launch window (hours)', hint: 'From when their content goes live.', kind: 'whole' },
      { key: 'creatorDiscountPercent', label: 'Creator code discount %', hint: 'CREATOR10 in the plan: after the launch window.', kind: 'percent' },
    ],
  },
  commission: {
    title: 'Commission',
    subtitle: 'What influencers earn: a rate on the amount paid after the discount, without GST.',
    icon: Percent,
    boxes: [
      { key: 'standardCommissionPercent', label: 'Standard %', hint: 'A standard partnership.', kind: 'percent' },
      { key: 'goodCommissionPercent', label: 'Good performer %', hint: 'For influencers who sell well.', kind: 'percent' },
      { key: 'premiumCommissionPercent', label: 'Premium %', hint: 'Premium influencers or special deals.', kind: 'percent' },
      { key: 'gstPercent', label: 'GST in plan prices %', hint: 'Taken out of the amount paid before commission.', kind: 'percent' },
      { key: 'holdDays', label: 'Hold (days)', hint: 'A commission waits this long so a refund can cancel it. Keep it longer than your refund window.', kind: 'whole' },
    ],
  },
  tax: {
    title: 'Tax deducted at source',
    subtitle: 'Section 194H on commission. Suggested in each payout; your accountant has the last word.',
    icon: Receipt,
    boxes: [
      { key: 'tdsPercent', label: 'TDS %', hint: 'With a PAN.', kind: 'percent' },
      { key: 'tdsNoPanPercent', label: 'TDS without PAN %', hint: 'When they have given no PAN.', kind: 'percent' },
      { key: 'tdsThresholdMinor', label: 'Threshold per year (₹)', hint: 'TDS starts once a financial year’s commission to one influencer passes this.', kind: 'rupees' },
    ],
  },
  links: {
    title: 'Kit and old link',
    subtitle: 'The kit partners get, and where links made before there were two apps go when IQ has no links of its own.',
    icon: Link2,
    boxes: [
      { key: 'landingUrl', label: 'Link goes to', hint: 'Only used when Apps → EatInsta POS IQ has no links. Each link adds its own tags.', kind: 'url' },
      { key: 'kitUrl', label: 'Marketing kit', hint: 'A shared folder with the product demo, logos and screenshots.', kind: 'url' },
    ],
  },
};

const shown = (s: ProgramSettings, b: Box): string => {
  const v = s[b.key];
  if (v === null) return '';
  return b.kind === 'rupees' ? fromPaise(v as number) : String(v);
};

/** The box's text as the server takes it, or an error. */
function read(b: Box, text: string): { value: number | string | null } | { error: string } {
  if (b.kind === 'url') return { value: text.trim() || null };
  if (b.kind === 'rupees') {
    const p = toPaise(text);
    return p === null || Number.isNaN(p) ? { error: 'An amount in rupees' } : { value: p };
  }
  const n = toNumber(text);
  if (n === null || Number.isNaN(n)) return { error: 'A number' };
  if (b.kind === 'whole' && !Number.isInteger(n)) return { error: 'A whole number' };
  return { value: n };
}

export default function ProgramSettingsPage() {
  const [tab, setTab] = React.useState('codes');
  const query = useProgram();
  return (
    <PanelPage title="Program settings" subtitle="The influencer programme's terms" tabs={TABS} tab={tab} onTab={setTab}>
      {tab === 'apps' ? (
        <AppLinksPanel />
      ) : query.isLoading ? (
        <Card>
          <LoadingState label="Loading settings…" />
        </Card>
      ) : query.isError || !query.data ? (
        <Card>
          <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
        </Card>
      ) : (
        // A save remounts the form with what the server now holds.
        <ProgramForm key={`${query.data.updatedAt}-${tab}`} settings={query.data} tab={tab} />
      )}
    </PanelPage>
  );
}

function ProgramForm({ settings, tab }: { settings: ProgramSettings; tab: string }) {
  const panel = PANELS[tab]!;
  const save = useSaveProgram();
  const [text, setText] = React.useState<Record<string, string>>(() => Object.fromEntries(panel.boxes.map((b) => [b.key, shown(settings, b)])));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const dirty = panel.boxes.some((b) => text[b.key] !== shown(settings, b));

  function submit() {
    const change: ProgramChange = {};
    const found: Record<string, string> = {};
    for (const b of panel.boxes) {
      if (text[b.key] === shown(settings, b)) continue;
      const r = read(b, text[b.key] ?? '');
      if ('error' in r) found[b.key] = r.error;
      else Object.assign(change, { [b.key]: r.value });
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    save.mutate(change, {
      onError: (err) => {
        const parts = formErrors(err, 'Could not save the settings. Please try again.');
        setErrors(parts.fields);
      },
    });
  }

  return (
    <Panel icon={panel.icon} title={panel.title} subtitle={panel.subtitle}>
      <div className={panel.boxes[0]?.kind === 'url' ? 'space-y-4' : 'grid grid-cols-1 gap-4 sm:grid-cols-2'}>
        {panel.boxes.map((b) => (
          <Field key={b.key} label={b.label} htmlFor={`program-${b.key}`} hint={b.hint} error={errors[b.key]}>
            <Input
              id={`program-${b.key}`}
              inputMode={b.kind === 'url' ? 'url' : 'decimal'}
              type={b.kind === 'url' ? 'url' : 'text'}
              value={text[b.key] ?? ''}
              placeholder={b.kind === 'url' ? 'https://' : undefined}
              aria-invalid={Boolean(errors[b.key])}
              onChange={(e) => setText((t) => ({ ...t, [b.key]: e.target.value }))}
            />
          </Field>
        ))}
      </div>
      <div className="mt-4 flex justify-end">
        <Button variant="primary" disabled={!dirty} loading={save.isPending} onClick={submit}>
          <Save /> Save changes
        </Button>
      </div>
    </Panel>
  );
}
