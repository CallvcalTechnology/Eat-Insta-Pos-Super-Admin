'use client';

// AI assistant → question packs (owner, 2026-12-18: prepaid packs first). An owner whose plan's
// questions are used up buys one of these in the app: through Razorpay, or (D63) as a consumable in
// the App Store on iPhone and iPad and in Google Play, when the pack names its product there. Its
// questions never expire.
// A change here applies to new purchases only: what was bought keeps its terms.

import * as React from 'react';
import { Package, Pencil, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { Toggle } from '@/components/ui/toggle';
import { rupees } from '@/lib/analytics/format';
import { ApiError } from '@/lib/api/client';
import type { AiPack } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { formatCount } from '@/lib/format';
import { useAiPacks, useSaveAiPack } from '@/lib/hooks/ai';

/** "₹49" or "₹49.50" typed by an admin, as paise; NaN when it is not a price. */
export function paiseFromRupees(text: string): number {
  const t = text.trim().replace(/[₹,\s]/g, '');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : Number.NaN;
}

export function PacksPanel() {
  const query = useAiPacks();
  const save = useSaveAiPack();
  const [editing, setEditing] = React.useState<AiPack | 'new' | null>(null);
  // Wallet top-ups are in their own panel (wallet-panel.tsx).
  const packs = (query.data?.items ?? []).filter((p) => p.creditMinor == null);

  return (
    <Card className="p-5">
      <div className="mb-2 flex items-center gap-2">
        <Package size={16} className="text-fg-muted" />
        <h2 className="text-[15px] font-semibold text-fg">Question packs</h2>
        <div className="ml-auto">
          <Button size="sm" variant="secondary" onClick={() => setEditing('new')}>
            <Plus /> Add pack
          </Button>
        </div>
      </div>
      <p className="mb-4 text-[13px] text-fg-muted">
        When an account has used its plan’s questions, the app offers these packs. Razorpay takes the payment on Android (India) and
        desktop; iPhone and iPad must use the App Store, and Play builds Google Play, so give a pack its consumable product id there
        (the product’s price is set in each store’s console). Bought questions never expire and are used only after the plan’s limit.
        A change applies to new purchases only.
      </p>
      {query.isLoading ? (
        <LoadingState label="Loading packs…" />
      ) : query.isError ? (
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      ) : packs.length === 0 ? (
        <p className="rounded-lg bg-surface-sunken px-3 py-4 text-center text-[13px] text-fg-muted">
          No packs yet. Until you add one, an account that reaches its limit waits for the next day or month.
        </p>
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Pack</TH>
              <TH align="right">Questions</TH>
              <TH align="right">Price</TH>
              <TH align="right">Per question</TH>
              <TH align="right">Sold</TH>
              <TH align="right">Revenue</TH>
              <TH>Stores</TH>
              <TH>On sale</TH>
              <TH />
            </TR>
          </THead>
          <tbody>
            {packs.map((p) => (
              <TR key={p.id}>
                <TD className="font-medium text-fg">{p.name}</TD>
                <TD align="right">{formatCount(p.questions)}</TD>
                <TD align="right">{rupees(p.priceMinor)}</TD>
                <TD align="right" className="text-fg-muted">
                  {rupees(Math.round(p.priceMinor / p.questions))}
                </TD>
                <TD align="right">{formatCount(p.sold)}</TD>
                <TD align="right">{rupees(p.revenueMinor)}</TD>
                <TD>
                  <div className="flex flex-wrap gap-1">
                    {p.appleProductId ? <Badge title={p.appleProductId}>App Store</Badge> : null}
                    {p.googleProductId ? <Badge title={p.googleProductId}>Google Play</Badge> : null}
                    {!p.appleProductId && !p.googleProductId ? <span className="text-[12px] text-fg-subtle">Razorpay only</span> : null}
                  </div>
                </TD>
                <TD>
                  <div className="flex items-center gap-2">
                    <Toggle
                      checked={p.active}
                      disabled={save.isPending}
                      label={`${p.name} on sale`}
                      onChange={(active) => save.mutate({ id: p.id, body: { active } }, { onError: (e) => alertError(e) })}
                    />
                    {p.active ? <Badge tone="success">On sale</Badge> : <Badge>Hidden</Badge>}
                  </div>
                </TD>
                <TD align="right">
                  <Button size="sm" variant="ghost" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}>
                    <Pencil />
                  </Button>
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
      {editing ? <PackDialog pack={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
    </Card>
  );
}

/** The toggle has no form to show a field error beside. */
const alertError = (e: unknown) => toast.error(describeError(e));

function PackDialog({ pack, onClose }: { pack: AiPack | null; onClose: () => void }) {
  const save = useSaveAiPack();
  const [name, setName] = React.useState(pack?.name ?? '');
  const [questions, setQuestions] = React.useState(pack ? String(pack.questions) : '');
  const [price, setPrice] = React.useState(pack ? String(pack.priceMinor / 100) : '');
  const [order, setOrder] = React.useState(pack ? String(pack.sortOrder) : '0');
  const [apple, setApple] = React.useState(pack?.appleProductId ?? '');
  const [google, setGoogle] = React.useState(pack?.googleProductId ?? '');
  const fields = save.error instanceof ApiError ? save.error.fieldErrors() : {};

  const q = /^\d+$/.test(questions.trim()) ? Number(questions.trim()) : Number.NaN;
  const paise = paiseFromRupees(price);
  const sort = /^\d+$/.test(order.trim()) ? Number(order.trim()) : Number.NaN;
  const valid = name.trim().length > 0 && q >= 1 && paise >= 100 && Number.isFinite(sort);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    const body = {
      name: name.trim(),
      questions: q,
      priceMinor: paise,
      sortOrder: sort,
      appleProductId: apple.trim() || null,
      googleProductId: google.trim() || null,
    };
    save.mutate({ id: pack?.id, body }, { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow="AI question packs" title={pack ? 'Edit pack' : 'Add pack'}>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Name" htmlFor="pack-name" required error={fields.name}>
            <Input id="pack-name" autoFocus value={name} maxLength={60} placeholder="50 questions" onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Questions" htmlFor="pack-questions" required error={fields.questions}>
              <Input id="pack-questions" inputMode="numeric" value={questions} placeholder="50" onChange={(e) => setQuestions(e.target.value)} />
            </Field>
            <Field label="Price (₹)" htmlFor="pack-price" required error={fields.priceMinor} hint="GST included. At least ₹1.">
              <Input id="pack-price" inputMode="decimal" value={price} placeholder="99" onChange={(e) => setPrice(e.target.value)} />
            </Field>
          </div>
          <Field label="Order in the app" htmlFor="pack-order" error={fields.sortOrder} hint="Lower shows first.">
            <Input id="pack-order" inputMode="numeric" value={order} onChange={(e) => setOrder(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="App Store product id" htmlFor="pack-apple" error={fields.appleProductId} hint="A consumable in App Store Connect.">
              <Input id="pack-apple" value={apple} placeholder="com.eatinsta.pos.ai50" onChange={(e) => setApple(e.target.value)} />
            </Field>
            <Field label="Google Play product id" htmlFor="pack-google" error={fields.googleProductId} hint="A consumable in Play Console.">
              <Input id="pack-google" value={google} placeholder="ai_questions_50" onChange={(e) => setGoogle(e.target.value)} />
            </Field>
          </div>
          {q >= 1 && paise >= 100 ? (
            <p className="text-[12.5px] text-fg-muted">{rupees(Math.round(paise / q))} per question</p>
          ) : null}
          {save.error && !(save.error instanceof ApiError && Object.keys(fields).length > 0) ? (
            <p className="text-[12.5px] text-danger">{describeError(save.error)}</p>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!valid} loading={save.isPending}>
              {pack ? 'Save pack' : 'Add pack'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
