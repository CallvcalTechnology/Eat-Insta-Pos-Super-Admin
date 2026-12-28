'use client';

// One account's AI wallet (pos-backend D87): the balance, the latest top-ups and charges, and
// adding or taking credit by hand.

import * as React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { paiseFromRupees } from '@/components/ai/packs-panel';
import { SectionCard } from '@/components/frame/detail-page';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { rupees } from '@/lib/analytics/format';
import type { AiWallet, AiWalletEntryKind } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { formatDateTime } from '@/lib/format';
import { useAdjustAiWallet, useAiWallet } from '@/lib/hooks/ai';

const KIND: Record<AiWalletEntryKind, string> = {
  TOP_UP: 'Top-up',
  USAGE: 'Question',
  REFUND: 'Refund',
  REFUND_REVERSED: 'Refund reversed',
  ADJUSTMENT: 'Adjusted by hand',
};

function detail(e: AiWallet['entries'][number]): string {
  if (e.kind === 'ADJUSTMENT') return [e.note, e.createdBy].filter(Boolean).join(' · ');
  if (e.costMicroUsd == null) return '';
  return `AI cost $${(e.costMicroUsd / 1_000_000).toFixed(4)} + ${(e.platformFeeBps ?? 0) / 100}% platform fee`;
}

export function AccountWallet({ userId }: { userId: string }) {
  const query = useAiWallet(userId);
  const [adjusting, setAdjusting] = React.useState(false);
  const w = query.data;
  return (
    <SectionCard
      title="AI wallet"
      flush
      actions={
        w ? (
          <>
            <span className="text-[13px] text-fg-muted">
              Balance <span className="font-semibold text-fg">{rupees(w.balanceMinor)}</span>
            </span>
            <Button onClick={() => setAdjusting(true)}>
              <SlidersHorizontal /> Adjust
            </Button>
          </>
        ) : null
      }
    >
      {query.isError ? (
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      ) : !w ? (
        <LoadingState label="Loading the wallet…" />
      ) : w.entries.length === 0 ? (
        <EmptyState title="Nothing yet" description="Top-ups and the questions paid from them show here." />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>When</TH>
              <TH>What</TH>
              <TH>Details</TH>
              <TH align="right">Amount</TH>
            </tr>
          </THead>
          <tbody>
            {w.entries.map((e) => (
              <TR key={e.id}>
                <TD>{formatDateTime(e.at)}</TD>
                <TD>{KIND[e.kind]}</TD>
                <TD className="text-fg-muted">{detail(e)}</TD>
                <TD align="right">{rupees(e.amountMinor)}</TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
      {adjusting ? <AdjustDialog userId={userId} onClose={() => setAdjusting(false)} /> : null}
    </SectionCard>
  );
}

function AdjustDialog({ userId, onClose }: { userId: string; onClose: () => void }) {
  const save = useAdjustAiWallet(userId);
  const [amount, setAmount] = React.useState('');
  const [note, setNote] = React.useState('');
  const taking = amount.trim().startsWith('-');
  const size = paiseFromRupees(amount.trim().replace(/^-/, ''));
  const valid = size > 0 && size <= 1_000_000 && note.trim().length >= 3;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || save.isPending) return;
    save.mutate({ amountMinor: taking ? -size : size, note: note.trim() }, { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow="AI wallet" title="Adjust the balance">
        <form onSubmit={submit} className="space-y-3">
          <Field label="Amount (₹)" htmlFor="adjust-amount" required hint="Up to ₹10,000. Start with a minus to take credit away.">
            <Input id="adjust-amount" autoFocus inputMode="text" value={amount} placeholder="50" onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Note" htmlFor="adjust-note" required hint="Why. Kept in the audit log.">
            <Input id="adjust-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
          </Field>
          {save.error ? <p className="text-[12.5px] text-danger">{describeError(save.error)}</p> : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!valid} loading={save.isPending}>
              {size > 0 ? `${taking ? 'Take' : 'Add'} ${rupees(size)}` : 'Save'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
