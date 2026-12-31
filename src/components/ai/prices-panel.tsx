'use client';

// AI assistant → model prices (owner, 2026-12-19: "cost data should be seeded and should be updated
// from official website with cron jobs, and accurate price should be shown on our admin panel").
// The server keeps every model's price (seeded, read daily from the provider's official pricing
// page, or set here by hand) and works out each call's cost from it when the call is made.

import * as React from 'react';
import { CircleAlert, ExternalLink, Pencil, RefreshCw, Tags, Undo2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { ApiError } from '@/lib/api/client';
import type { AiModelPrice, AiModelPriceRow, AiPriceSource, AiProviderKind } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { formatDateTime, relativeTime } from '@/lib/format';
import { useAiPrices, useOfficialAiPrice, useRefreshAiPrices, useSetAiPrice } from '@/lib/hooks/ai';

/** "$0.20", "$4", "$0.125": US dollars per million tokens, as the provider's own page writes them. */
export function usdPerMTok(n: number): string {
  const fixed = n.toFixed(n < 1 ? 3 : 2).replace(/0+$/, '').replace(/\.$/, '');
  const [whole, frac = ''] = fixed.split('.');
  return `$${whole}${frac ? `.${frac.padEnd(2, '0')}` : ''}`;
}

const SOURCE: Record<AiPriceSource, { label: string; tone: 'success' | 'neutral' | 'warning' }> = {
  OFFICIAL: { label: 'Official', tone: 'success' },
  SEED: { label: 'Built in', tone: 'neutral' },
  ADMIN: { label: 'Set here', tone: 'warning' },
};

export function PricesPanel({ kind, providerName }: { kind: AiProviderKind; providerName: string }) {
  const query = useAiPrices(kind);
  const refresh = useRefreshAiPrices(kind);
  const official = useOfficialAiPrice(kind);
  const [editing, setEditing] = React.useState<AiModelPriceRow | null>(null);
  const t = query.data;
  // The chosen model first, then the provider's list order.
  const rows = t ? [...t.items].sort((a, b) => Number(b.inUse) - Number(a.inUse)) : [];
  const failed = t?.lastRun?.outcome === 'FAILED';
  // Only Anthropic's page is read daily; the other providers' prices are kept by hand.
  const read = t ? t.refreshEveryHours > 0 : true;

  return (
    <Card className="p-5">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Tags size={16} className="text-fg-muted" />
        <h2 className="text-[15px] font-semibold text-fg">{providerName} model prices</h2>
        <span className="text-[12px] text-fg-subtle">US dollars per million tokens</span>
        <div className="ml-auto flex items-center gap-2">
          {t ? (
            <a href={t.sourceUrl.replace(/\.md$/, '')} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12.5px] text-fg-muted hover:text-fg">
              Official page <ExternalLink size={12} />
            </a>
          ) : null}
          {read ? (
            <Button size="sm" variant="secondary" loading={refresh.isPending} onClick={() => refresh.mutate()}>
              <RefreshCw /> Check now
            </Button>
          ) : null}
        </div>
      </div>
      <p className="mb-3 text-[13px] text-fg-muted">
        {read
          ? `Read from the official pricing page every ${t?.refreshEveryHours ?? 24} hours.`
          : 'Kept by hand: this provider’s prices are not read from its pricing page, so change them here when it changes them.'}{' '}
        Each question’s cost is worked out with the price of the day it was asked; changing a price here never changes past costs.
        {read ? ' A price set by hand stays until you hand it back.' : ''}
      </p>
      {t ? (
        <p className={`mb-4 flex items-center gap-1.5 text-[12.5px] ${failed ? 'text-danger' : 'text-fg-muted'}`}>
          {failed ? <CircleAlert size={14} /> : null}
          {t.lastRun
            ? failed
              ? `Last check failed ${relativeTime(t.lastRun.at)}: ${t.lastRun.message ?? 'unknown error'}. The prices below are the last good ones${t.lastOkAt ? `, from ${formatDateTime(t.lastOkAt)}` : ''}.`
              : `Last checked ${relativeTime(t.lastRun.at)} · ${t.lastRun.found} models read, ${t.lastRun.changed} changed, ${t.lastRun.added} added.`
            : read
              ? 'Not checked against the official page yet: these are the prices built into the server.'
              : 'These are the prices built into the server, and the ones set by hand.'}
        </p>
      ) : null}
      {t?.lastRun?.message && !failed ? <p className="mb-4 text-[12.5px] text-warning">{t.lastRun.message}</p> : null}
      {query.isLoading ? (
        <LoadingState label="Loading prices…" />
      ) : query.isError || !t ? (
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Model</TH>
              <TH align="right">Input</TH>
              <TH align="right">Output</TH>
              <TH align="right">Cache read</TH>
              <TH align="right">Cache write</TH>
              <TH>Source</TH>
              <TH>Checked</TH>
              <TH />
            </TR>
          </THead>
          <tbody>
            {rows.map((r) => (
              <TR key={r.model}>
                <TD>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-fg">{r.displayName}</span>
                    {r.inUse ? <Badge tone="info">In use</Badge> : null}
                  </div>
                  <div className="font-mono text-[11.5px] text-fg-subtle">{r.model}</div>
                </TD>
                <TD align="right">{usdPerMTok(r.input)}</TD>
                <TD align="right">{usdPerMTok(r.output)}</TD>
                <TD align="right">{usdPerMTok(r.cacheRead)}</TD>
                <TD align="right">{usdPerMTok(r.cacheWrite)}</TD>
                <TD>
                  <Badge tone={SOURCE[r.source].tone}>{SOURCE[r.source].label}</Badge>
                </TD>
                <TD className="text-[12.5px] text-fg-muted" title={r.checkedAt ? formatDateTime(r.checkedAt) : undefined}>
                  {r.checkedAt ? relativeTime(r.checkedAt) : '—'}
                </TD>
                <TD align="right">
                  <div className="flex justify-end gap-1">
                    {r.source === 'ADMIN' ? (
                      <Button size="sm" variant="ghost" aria-label={`Use the official price for ${r.displayName}`} loading={official.isPending && official.variables === r.model} onClick={() => official.mutate(r.model)}>
                        <Undo2 />
                      </Button>
                    ) : null}
                    <Button size="sm" variant="ghost" aria-label={`Set the price of ${r.displayName}`} onClick={() => setEditing(r)}>
                      <Pencil />
                    </Button>
                  </div>
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
      {editing ? <PriceDialog kind={kind} row={editing} onClose={() => setEditing(null)} /> : null}
    </Card>
  );
}

const toNumber = (s: string) => (/^\d+(\.\d{1,6})?$/.test(s.trim()) ? Number(s.trim()) : Number.NaN);

function PriceDialog({ kind, row, onClose }: { kind: AiProviderKind; row: AiModelPriceRow; onClose: () => void }) {
  const save = useSetAiPrice(kind);
  const [v, setV] = React.useState({ input: String(row.input), output: String(row.output), cacheRead: String(row.cacheRead), cacheWrite: String(row.cacheWrite) });
  const price: AiModelPrice = { input: toNumber(v.input), output: toNumber(v.output), cacheRead: toNumber(v.cacheRead), cacheWrite: toNumber(v.cacheWrite) };
  const valid = Object.values(price).every((n) => Number.isFinite(n) && n <= 10_000);
  const fields = save.error instanceof ApiError ? save.error.fieldErrors() : {};
  const field = (key: keyof AiModelPrice, label: string) => (
    <Field label={label} htmlFor={`price-${key}`} error={fields[key]}>
      <Input id={`price-${key}`} inputMode="decimal" value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} />
    </Field>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow="AI model price" title={row.displayName}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) save.mutate({ model: row.model, price }, { onSuccess: onClose });
          }}
        >
          <p className="text-[12.5px] text-fg-muted">
            US dollars per million tokens. A price set here is kept until you hand it back to the daily check; it applies to questions from now on.
          </p>
          <div className="grid grid-cols-2 gap-3">
            {field('input', 'Input')}
            {field('output', 'Output')}
            {field('cacheRead', 'Cache read')}
            {field('cacheWrite', 'Cache write (5 min)')}
          </div>
          {save.error && Object.keys(fields).length === 0 ? <p className="text-[12.5px] text-danger">{describeError(save.error)}</p> : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!valid} loading={save.isPending}>
              Save price
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
