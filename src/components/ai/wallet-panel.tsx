'use client';

// AI assistant → AI wallet (owner, 2026-12-28; pos-backend D87). Past the plan's questions an owner
// pays for what they use from prepaid credit. A question costs what the AI cost us plus the platform
// fee; a top-up's price adds GST and what the payment provider keeps, so neither side loses.

import * as React from 'react';
import Link from 'next/link';
import { Pencil, Plus, Save, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { paiseFromRupees } from '@/components/ai/packs-panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { Toggle } from '@/components/ui/toggle';
import { topUpPrice } from '@/lib/ai';
import { rupees } from '@/lib/analytics/format';
import { ApiError } from '@/lib/api/client';
import type { AiPack, AiSettings, AiSettingsChange } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { formatCount } from '@/lib/format';
import { useAiPacks, useSaveAiPack, useSaveAiSettings } from '@/lib/hooks/ai';

const FEES = [
  { key: 'walletPlatformFeeBps', id: 'fee-platform', label: 'Platform fee (%)', hint: 'Ours. Added to each question’s AI cost.', max: 100 },
  { key: 'walletGstBps', id: 'fee-gst', label: 'GST (%)', hint: 'Added to a top-up’s price.', max: 50 },
  { key: 'walletRazorpayFeeBps', id: 'fee-razorpay', label: 'Razorpay fee (%)', hint: 'With the GST on it: 2% is 2.36%.', max: 50 },
  { key: 'walletAppleFeeBps', id: 'fee-apple', label: 'App Store fee (%)', hint: 'Your Apple rate, for the price to set there.', max: 50 },
  { key: 'walletGoogleFeeBps', id: 'fee-google', label: 'Google Play fee (%)', hint: 'Your Play rate, for the price to set there.', max: 50 },
] as const;
type FeeKey = (typeof FEES)[number]['key'];

/** "2.36" as basis points; NaN when it is not a percentage with at most two decimals. */
const bpsOf = (text: string) => (/^\d+(\.\d{1,2})?$/.test(text.trim()) ? Math.round(Number(text.trim()) * 100) : Number.NaN);

export function WalletPanel({ settings }: { settings: AiSettings }) {
  const query = useAiPacks();
  const save = useSaveAiPack();
  const [editing, setEditing] = React.useState<AiPack | 'new' | null>(null);
  const topUps = (query.data?.items ?? []).filter((p) => p.creditMinor != null);

  return (
    <Card className="p-5">
      <div className="mb-2 flex items-center gap-2">
        <Wallet size={16} className="text-fg-muted" />
        <h2 className="text-[15px] font-semibold text-fg">AI wallet</h2>
        <div className="ml-auto">
          <Button size="sm" variant="secondary" onClick={() => setEditing('new')}>
            <Plus /> Add top-up
          </Button>
        </div>
      </div>
      <p className="mb-4 text-[13px] text-fg-muted">
        When an account has used its plan’s questions and any question packs, each question is paid from its wallet: what the AI cost us
        plus the platform fee. The lifetime plan’s monthly limit is set with the one-time payment on the{' '}
        <Link href="/settings" className="font-medium text-primary underline-offset-2 hover:underline">
          Settings
        </Link>{' '}
        page.
      </p>
      <FeesForm settings={settings} />
      <h3 className="mb-2 mt-6 text-[13px] font-semibold text-fg">Top-ups</h3>
      {query.isLoading ? (
        <LoadingState label="Loading top-ups…" />
      ) : query.isError ? (
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      ) : topUps.length === 0 ? (
        <p className="rounded-lg bg-surface-sunken px-3 py-4 text-center text-[13px] text-fg-muted">No top-ups yet. Until you add one, the app does not offer the wallet.</p>
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Top-up</TH>
              <TH align="right">Credit</TH>
              <TH align="right">GST</TH>
              <TH align="right">Payment fee</TH>
              <TH align="right">Customer pays</TH>
              <TH align="right">Sold</TH>
              <TH>Set in the stores</TH>
              <TH>On sale</TH>
              <TH />
            </TR>
          </THead>
          <tbody>
            {topUps.map((p) => {
              const price = topUpPrice(p.creditMinor!, settings.walletGstBps, settings.walletRazorpayFeeBps);
              return (
                <TR key={p.id}>
                  <TD className="font-medium text-fg">{p.name}</TD>
                  <TD align="right">{rupees(price.creditMinor)}</TD>
                  <TD align="right">{rupees(price.gstMinor)}</TD>
                  <TD align="right">{rupees(price.paymentFeeMinor)}</TD>
                  <TD align="right" className="font-medium text-fg">
                    {rupees(price.priceMinor)}
                  </TD>
                  <TD align="right">{formatCount(p.sold)}</TD>
                  <TD>
                    <div className="flex flex-wrap gap-1">
                      {p.appleProductId ? (
                        <Badge title={p.appleProductId}>App Store {rupees(topUpPrice(p.creditMinor!, settings.walletGstBps, settings.walletAppleFeeBps).priceMinor)}</Badge>
                      ) : null}
                      {p.googleProductId ? (
                        <Badge title={p.googleProductId}>Google Play {rupees(topUpPrice(p.creditMinor!, settings.walletGstBps, settings.walletGoogleFeeBps).priceMinor)}</Badge>
                      ) : null}
                      {!p.appleProductId && !p.googleProductId ? <span className="text-[12px] text-fg-subtle">Razorpay only</span> : null}
                    </div>
                  </TD>
                  <TD>
                    <Toggle
                      checked={p.active}
                      disabled={save.isPending}
                      label={`${p.name} on sale`}
                      onChange={(active) => save.mutate({ id: p.id, body: { active } }, { onError: (e) => toast.error(describeError(e)) })}
                    />
                  </TD>
                  <TD align="right">
                    <Button size="sm" variant="ghost" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}>
                      <Pencil />
                    </Button>
                  </TD>
                </TR>
              );
            })}
          </tbody>
        </Table>
      )}
      {editing ? <TopUpDialog topUp={editing === 'new' ? null : editing} settings={settings} onClose={() => setEditing(null)} /> : null}
    </Card>
  );
}

function FeesForm({ settings }: { settings: AiSettings }) {
  const save = useSaveAiSettings();
  const [fees, setFees] = React.useState(() => Object.fromEntries(FEES.map((f) => [f.key, String(settings[f.key] / 100)])) as Record<FeeKey, string>);
  const [least, setLeast] = React.useState(String(settings.walletMinBalanceMinor / 100));

  const change: AiSettingsChange = {};
  for (const f of FEES) if (bpsOf(fees[f.key]) !== settings[f.key]) change[f.key] = bpsOf(fees[f.key]);
  const leastMinor = paiseFromRupees(least);
  if (leastMinor !== settings.walletMinBalanceMinor) change.walletMinBalanceMinor = leastMinor;
  const valid = FEES.every((f) => bpsOf(fees[f.key]) <= f.max * 100) && leastMinor >= 100 && leastMinor <= 100_000;
  const dirty = Object.keys(change).length > 0;

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEES.map((f) => (
          <Field key={f.key} label={f.label} htmlFor={f.id} hint={f.hint} error={bpsOf(fees[f.key]) <= f.max * 100 ? undefined : `A percentage from 0 to ${f.max}`}>
            <Input id={f.id} inputMode="decimal" value={fees[f.key]} onChange={(e) => setFees((x) => ({ ...x, [f.key]: e.target.value }))} />
          </Field>
        ))}
        <Field label="Least balance to ask (₹)" htmlFor="fee-least" hint="₹1 to ₹1,000. A question’s cost is known only after it.">
          <Input id="fee-least" inputMode="decimal" value={least} onChange={(e) => setLeast(e.target.value)} />
        </Field>
      </div>
      <div className="mt-4 flex justify-end">
        <Button variant="primary" disabled={!dirty || !valid} loading={save.isPending} onClick={() => save.mutate(change)}>
          <Save /> Save fees
        </Button>
      </div>
    </>
  );
}

function TopUpDialog({ topUp, settings, onClose }: { topUp: AiPack | null; settings: AiSettings; onClose: () => void }) {
  const save = useSaveAiPack();
  const [name, setName] = React.useState(topUp?.name ?? '');
  const [credit, setCredit] = React.useState(topUp ? String(topUp.creditMinor! / 100) : '');
  const [order, setOrder] = React.useState(topUp ? String(topUp.sortOrder) : '0');
  const [apple, setApple] = React.useState(topUp?.appleProductId ?? '');
  const [google, setGoogle] = React.useState(topUp?.googleProductId ?? '');
  const fields = save.error instanceof ApiError ? save.error.fieldErrors() : {};

  const creditMinor = paiseFromRupees(credit);
  const sort = /^\d+$/.test(order.trim()) ? Number(order.trim()) : Number.NaN;
  const creditOk = creditMinor >= 100 && creditMinor <= 10_000_000;
  const valid = name.trim().length > 0 && creditOk && Number.isFinite(sort);
  const priced = (feeBps: number) => topUpPrice(creditMinor, settings.walletGstBps, feeBps);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    const body = { name: name.trim(), creditMinor, sortOrder: sort, appleProductId: apple.trim() || null, googleProductId: google.trim() || null };
    save.mutate({ id: topUp?.id, body }, { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow="AI wallet" title={topUp ? 'Edit top-up' : 'Add top-up'}>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Name" htmlFor="topup-name" required error={fields.name}>
            <Input id="topup-name" autoFocus value={name} maxLength={60} placeholder="Starter" onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Credit (₹)" htmlFor="topup-credit" required error={fields.creditMinor} hint="What goes into the wallet.">
              <Input id="topup-credit" inputMode="decimal" value={credit} placeholder="100" onChange={(e) => setCredit(e.target.value)} />
            </Field>
            <Field label="Order in the app" htmlFor="topup-order" error={fields.sortOrder} hint="Lower shows first.">
              <Input id="topup-order" inputMode="numeric" value={order} onChange={(e) => setOrder(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="App Store product id" htmlFor="topup-apple" error={fields.appleProductId} hint="A consumable in App Store Connect.">
              <Input id="topup-apple" value={apple} placeholder="com.eatinsta.pos.credit100" onChange={(e) => setApple(e.target.value)} />
            </Field>
            <Field label="Google Play product id" htmlFor="topup-google" error={fields.googleProductId} hint="A consumable in Play Console.">
              <Input id="topup-google" value={google} placeholder="ai_credit_100" onChange={(e) => setGoogle(e.target.value)} />
            </Field>
          </div>
          {creditOk ? (
            <div className="rounded-lg bg-surface-sunken px-3 py-2 text-[12.5px] text-fg-muted">
              <p>
                Customer pays {rupees(priced(settings.walletRazorpayFeeBps).priceMinor)} through Razorpay: GST {rupees(priced(settings.walletRazorpayFeeBps).gstMinor)}, payment fee{' '}
                {rupees(priced(settings.walletRazorpayFeeBps).paymentFeeMinor)}.
              </p>
              <p>
                To lose nothing, price it at {rupees(priced(settings.walletAppleFeeBps).priceMinor)} or more in the App Store and{' '}
                {rupees(priced(settings.walletGoogleFeeBps).priceMinor)} or more in Google Play.
              </p>
            </div>
          ) : null}
          {save.error && !(save.error instanceof ApiError && Object.keys(fields).length > 0) ? (
            <p className="text-[12.5px] text-danger">{describeError(save.error)}</p>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!valid} loading={save.isPending}>
              {topUp ? 'Save top-up' : 'Add top-up'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
