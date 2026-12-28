'use client';

// AI assistant → Product learning (owner, 2026-12-28: "product learning table with cron job setup …
// managed from admin panel, admin can switch off cron job … admin can manually run cron jobs"). The job
// reads the products clothes shops sell (what each is, for whom, which colours), so that LabPOS can match
// them to a customer. It reads only new and changed products. Off, nothing is read by itself, and the app
// says so; "Run now" works either way, as long as the AI assistant itself is on.

import * as React from 'react';
import { CheckCircle2, CircleAlert, Clock3, Play, RotateCcw, Save, Shirt, Store, XCircle } from 'lucide-react';
import { PanelCard } from '@/components/dashboard/panels';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { Pagination } from '@/components/frame/pagination';
import { PageShell } from '@/components/shell/page-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { Toggle } from '@/components/ui/toggle';
import { rupees } from '@/lib/analytics/format';
import { aiWord, learningError, paiseOf } from '@/lib/ai';
import type { AiLearning, AiLearningOutcome, AiLearningProduct, AiLearningShop, AiLearningStatus } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { formatCount, formatDateTime, relativeTime } from '@/lib/format';
import { useAiLearning, useAiLearningProducts, useLearnAgain, useRunAiLearning, useSaveAiLearning } from '@/lib/hooks/ai';
import { useDebounced } from '@/lib/hooks/debounce';

export default function AiLearningPage() {
  const query = useAiLearning();
  const d = query.data;
  return (
    <PageShell title="Product learning" subtitle="What the AI reads from clothes shops' products, so LabPOS can match an outfit to a customer">
      <div className="mx-auto w-full max-w-[1200px] space-y-4">
        {!d && query.isError ? (
          <Card>
            <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
          </Card>
        ) : !d ? (
          <Card>
            <LoadingState label="Loading product learning…" />
          </Card>
        ) : (
          <>
            <JobCard d={d} />
            <MetricBand columns={4}>
              <MetricCard icon={CheckCircle2} tone="success" label="Learned" value={formatCount(d.products.LEARNED)} hint="Can be matched in the app" />
              <MetricCard icon={Clock3} tone="info" label="Waiting" value={formatCount(d.products.WAITING)} hint="New or changed since they were read" />
              <MetricCard icon={Shirt} tone="neutral" label="Not clothes" value={formatCount(d.products.NOT_CLOTHES)} hint="Left out of matching" />
              <MetricCard icon={XCircle} tone={d.products.FAILED > 0 ? 'danger' : 'neutral'} label="Not read" value={formatCount(d.products.FAILED)} hint="Given up after three tries" />
            </MetricBand>
            <RunsPanel d={d} />
            <ShopsPanel shops={d.shops} />
            <ProductsPanel d={d} />
          </>
        )}
      </div>
    </PageShell>
  );
}

// ── the job: on or off, how often, Run now ──

const HOURS = [
  { value: '1', label: 'Every hour' },
  { value: '3', label: 'Every 3 hours' },
  { value: '6', label: 'Every 6 hours' },
  { value: '12', label: 'Every 12 hours' },
  { value: '24', label: 'Once a day' },
  { value: '168', label: 'Once a week' },
];

function JobCard({ d }: { d: AiLearning }) {
  const save = useSaveAiLearning();
  const run = useRunAiLearning();
  const ready = d.ai === 'READY';
  const state = d.running
    ? { tone: 'info' as const, label: 'Running' }
    : !ready
      ? { tone: 'warning' as const, label: 'AI is off' }
      : d.scheduleOn
        ? { tone: 'success' as const, label: 'On' }
        : { tone: 'neutral' as const, label: 'Off' };
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Shirt size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-fg">Learn products on a schedule</p>
          <p className="text-[13px] text-fg-muted">
            {d.scheduleOn
              ? 'Reads only new and changed products. A run with nothing to read costs nothing.'
              : 'Off: no product is read by itself. Shops can still match what was learned before, and Run now still works.'}
          </p>
        </div>
        <Badge tone={state.tone}>{state.label}</Badge>
        <Toggle label="Learn products on a schedule" checked={d.scheduleOn} disabled={save.isPending} onChange={(scheduleOn) => save.mutate({ scheduleOn })} />
      </div>
      {!ready ? (
        <p className="mt-4 flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2 text-[12.5px] text-warning">
          <CircleAlert size={14} className="mt-0.5 shrink-0" />
          {d.ai === 'OFF'
            ? 'The AI assistant is turned off, so nothing can be read, on the schedule or by hand. Turn it on under AI providers & limits.'
            : 'No AI provider is ready, so nothing can be read. Save a key and pick a model under AI providers & limits.'}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-border pt-4">
        <Field label="How often" htmlFor="learn-hours">
          <Select id="learn-hours" className="w-44" value={String(d.everyHours)} disabled={save.isPending} onValueChange={(v) => save.mutate({ everyHours: Number(v) })} options={HOURS} />
        </Field>
        <MaxProducts key={d.maxProductsPerRun} saved={d.maxProductsPerRun} saving={save.isPending} onSave={(maxProductsPerRun) => save.mutate({ maxProductsPerRun })} />
        <span className="flex-1" />
        <div className="text-right text-[12px] text-fg-muted">
          <p title={d.lastCheckAt ? formatDateTime(d.lastCheckAt) : undefined}>Last look on schedule: {d.lastCheckAt ? relativeTime(d.lastCheckAt) : 'never'}</p>
          <p>Next: {d.nextCheckAt ? `about ${formatDateTime(d.nextCheckAt)}` : 'not scheduled'}</p>
        </div>
        <Button variant="primary" disabled={!ready || d.running} loading={run.isPending} onClick={() => run.mutate()}>
          <Play /> {d.running ? 'Running…' : 'Run now'}
        </Button>
      </div>
    </Card>
  );
}

function MaxProducts({ saved, saving, onSave }: { saved: number; saving: boolean; onSave: (n: number) => void }) {
  const [text, setText] = React.useState(String(saved));
  const n = /^\d+$/.test(text.trim()) ? Number(text.trim()) : Number.NaN;
  const valid = n >= 20 && n <= 5_000;
  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && n !== saved) onSave(n);
      }}
    >
      <Field label="Most products per run" htmlFor="learn-max" error={text.trim() !== '' && !valid ? '20 to 5,000' : undefined}>
        <Input id="learn-max" className="w-32" inputMode="numeric" value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      {n !== saved ? (
        <Button type="submit" disabled={!valid} loading={saving}>
          <Save /> Save
        </Button>
      ) : null}
    </form>
  );
}

// ── the runs ──

const OUTCOME: Record<AiLearningOutcome, { label: string; tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral' }> = {
  RUNNING: { label: 'Running', tone: 'info' },
  OK: { label: 'Done', tone: 'success' },
  PARTIAL: { label: 'Partly done', tone: 'warning' },
  FAILED: { label: 'Failed', tone: 'danger' },
  STOPPED: { label: 'Stopped', tone: 'neutral' },
};

function RunsPanel({ d }: { d: AiLearning }) {
  return (
    <PanelCard title="Latest runs" subtitle="The last 20. A look that found nothing to read is not listed.">
      {d.runs.length === 0 ? (
        <p className="py-3 text-[12px] text-fg-subtle">No run yet. The first one starts once a clothes shop’s app has sent its products.</p>
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Started</TH>
              <TH>By</TH>
              <TH>Result</TH>
              <TH align="right">Found</TH>
              <TH align="right">Learned</TH>
              <TH align="right">Not clothes</TH>
              <TH align="right">Not read</TH>
              <TH align="right">Cost</TH>
            </TR>
          </THead>
          <tbody>
            {d.runs.map((r) => (
              <TR key={r.id}>
                <TD className="whitespace-nowrap" title={formatDateTime(r.startedAt)}>
                  {relativeTime(r.startedAt)}
                </TD>
                <TD>{r.trigger === 'SCHEDULE' ? 'Schedule' : (r.startedByName ?? 'An admin')}</TD>
                <TD>
                  <Badge tone={OUTCOME[r.outcome].tone}>{OUTCOME[r.outcome].label}</Badge>
                  {r.error ? <span className="mt-1 block text-[12px] text-fg-muted">{learningError(r.error)}</span> : null}
                </TD>
                <TD align="right" className="tabular">{formatCount(r.found)}</TD>
                <TD align="right" className="tabular">{formatCount(r.learned)}</TD>
                <TD align="right" className="tabular">{formatCount(r.notClothes)}</TD>
                <TD align="right" className="tabular">{formatCount(r.failed)}</TD>
                <TD align="right" className="tabular">
                  {rupees(paiseOf(r.costMicroUsd, d.usdInrPaise))}
                  <span className="block text-[11px] text-fg-muted">{formatCount(r.calls)} calls</span>
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </PanelCard>
  );
}

// ── the shops ──

const shopName = (s: { businessName?: string | null; name?: string | null }) => s.businessName ?? s.name ?? 'A shop with no name';

function ShopsPanel({ shops }: { shops: AiLearningShop[] }) {
  const again = useLearnAgain();
  const [asking, setAsking] = React.useState<AiLearningShop | null>(null);
  if (shops.length === 0) return null;
  return (
    <PanelCard title="Shops" subtitle="Clothes shops whose app sent its products">
      <Table>
        <THead>
          <TR>
            <TH>Shop</TH>
            <TH align="right">Products</TH>
            <TH align="right">Learned</TH>
            <TH align="right">Waiting</TH>
            <TH align="right">Not read</TH>
            <TH>Last learned</TH>
            <TH />
          </TR>
        </THead>
        <tbody>
          {shops.map((s) => (
            <TR key={s.businessId}>
              <TD>
                <span className="inline-flex items-center gap-2 font-medium">
                  <Store size={14} className="text-fg-muted" /> {shopName(s)}
                </span>
              </TD>
              <TD align="right" className="tabular">{formatCount(s.products)}</TD>
              <TD align="right" className="tabular">{formatCount(s.learned)}</TD>
              <TD align="right" className="tabular">{formatCount(s.waiting)}</TD>
              <TD align="right" className="tabular">{formatCount(s.failed)}</TD>
              <TD className="text-fg-muted">{s.lastLearnedAt ? relativeTime(s.lastLearnedAt) : 'Not yet'}</TD>
              <TD align="right">
                <Button size="sm" variant="ghost" aria-label={`Read all products of ${shopName(s)} again`} onClick={() => setAsking(s)}>
                  <RotateCcw /> Read all again
                </Button>
              </TD>
            </TR>
          ))}
        </tbody>
      </Table>
      <ConfirmDialog
        open={asking !== null}
        onOpenChange={(o) => !o && setAsking(null)}
        title={`Read all products of ${asking ? shopName(asking) : ''} again?`}
        description={`The next run reads all ${formatCount(asking?.products ?? 0)} of them once more, and pays the AI provider for it. What was learned stays in use until then.`}
        confirmLabel="Read again"
        loading={again.isPending}
        onConfirm={() => asking && again.mutate({ businessId: asking.businessId }, { onSuccess: () => setAsking(null) })}
      />
    </PanelCard>
  );
}

// ── the product learning table ──

const STATUS: Record<AiLearningStatus, { label: string; tone: 'success' | 'info' | 'neutral' | 'danger' }> = {
  WAITING: { label: 'Waiting', tone: 'info' },
  LEARNED: { label: 'Learned', tone: 'success' },
  NOT_CLOTHES: { label: 'Not clothes', tone: 'neutral' },
  FAILED: { label: 'Not read', tone: 'danger' },
};
const ALL = 'ALL';
const LIMIT = 25;

function ProductsPanel({ d }: { d: AiLearning }) {
  const [status, setStatus] = React.useState<string>(ALL);
  const [businessId, setBusinessId] = React.useState(ALL);
  const [text, setText] = React.useState('');
  const [page, setPage] = React.useState(1);
  const q = useDebounced(text.trim());
  const again = useLearnAgain();
  const query = useAiLearningProducts(
    {
      ...(businessId === ALL ? {} : { businessId }),
      ...(status === ALL ? {} : { status: status as AiLearningStatus }),
      ...(q ? { q } : {}),
      page,
      limit: LIMIT,
    },
    Object.values(d.products).join('-'),
  );
  const rows = query.data;
  const filtered = businessId !== ALL || status !== ALL || q !== '';
  const first = <A,>(set: (a: A) => void) => (a: A) => {
    set(a);
    setPage(1);
  };
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
        <h2 className="mr-auto text-[15px] font-semibold text-fg">Product learning table</h2>
        <Input className="w-56" aria-label="Search products" placeholder="Search product or category" value={text} onChange={(e) => first(setText)(e.target.value)} />
        <Select
          className="w-52"
          aria-label="Shop"
          value={businessId}
          onValueChange={first(setBusinessId)}
          options={[{ value: ALL, label: 'All shops' }, ...d.shops.map((s) => ({ value: s.businessId, label: shopName(s) }))]}
        />
        <Select
          className="w-40"
          aria-label="Status"
          value={status}
          onValueChange={first(setStatus)}
          options={[{ value: ALL, label: 'All statuses' }, ...Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label }))]}
        />
      </div>
      {query.isError ? (
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      ) : !rows ? (
        <LoadingState label="Loading products…" />
      ) : rows.items.length === 0 ? (
        <EmptyState
          title={filtered ? 'No product matches' : 'No products yet'}
          description={filtered ? 'Try another search or filter.' : 'They come from LabPOS once a clothes shop opens "Match an outfit" and agrees to it.'}
        />
      ) : (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Product</TH>
                <TH>Shop</TH>
                <TH>Status</TH>
                <TH>What it is</TH>
                <TH>Colours</TH>
                <TH>Read</TH>
                <TH />
              </TR>
            </THead>
            <tbody>
              {rows.items.map((p) => (
                <ProductRow key={p.id} p={p} busy={again.isPending} onAgain={() => again.mutate({ businessId: p.businessId, ids: [p.id] })} />
              ))}
            </tbody>
          </Table>
          <Pagination page={rows.page} limit={rows.limit} total={rows.total} onPage={setPage} />
        </>
      )}
    </Card>
  );
}

function ProductRow({ p, busy, onAgain }: { p: AiLearningProduct; busy: boolean; onAgain: () => void }) {
  const words = (list: string[]) => list.map(aiWord).join(', ');
  return (
    <TR>
      <TD>
        <span className="font-medium">{p.name}</span>
        <span className="block text-[12px] text-fg-muted">{[p.category, p.options.slice(0, 6).join(', ')].filter(Boolean).join(' · ')}</span>
      </TD>
      <TD className="text-fg-muted">{shopName(p)}</TD>
      <TD>
        <Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge>
        {p.error ? <span className="mt-1 block text-[12px] text-fg-muted">{learningError(p.error)}</span> : null}
      </TD>
      <TD>
        {p.slot ? aiWord(p.slot) : '—'}
        {p.wearers.length + p.occasions.length > 0 ? <span className="block text-[12px] text-fg-muted">{words([...p.wearers, ...p.occasions])}</span> : null}
      </TD>
      <TD>{p.colours.length > 0 ? words(p.colours) : '—'}</TD>
      <TD className="whitespace-nowrap text-fg-muted" title={p.learnedAt ? formatDateTime(p.learnedAt) : undefined}>
        {p.learnedAt ? relativeTime(p.learnedAt) : 'Not yet'}
      </TD>
      <TD align="right">
        {p.status === 'WAITING' ? null : (
          <Button size="sm" variant="ghost" disabled={busy} aria-label={`Read ${p.name} again`} onClick={onAgain}>
            <RotateCcw />
          </Button>
        )}
      </TD>
    </TR>
  );
}
