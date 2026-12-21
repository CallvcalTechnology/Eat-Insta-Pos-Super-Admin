'use client';

// An influencer's record, Wallet tab: what we owe them (on hold, payable now), what they earned and
// were paid, every entry with the balance after it, and adding or taking an amount with a reason.
// An adjustment is paid with their next payout.

import * as React from 'react';
import { CircleMinus, CirclePlus, Clock, HandCoins, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { SectionCard } from '@/components/frame/detail-page';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { Pagination } from '@/components/frame/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { rupees } from '@/lib/analytics/format';
import type { InfluencerDetail, WalletEntryKind } from '@/lib/api/types';
import { describeError, formErrors } from '@/lib/describe-error';
import { formatDateTime } from '@/lib/format';
import { useAdjustWallet, useInfluencerWallet } from '@/lib/hooks/marketing';
import { toPaise, WALLET_KIND_LABEL } from '@/lib/marketing';

const TONE: Record<WalletEntryKind, 'success' | 'danger' | 'info' | 'warning' | 'neutral'> = {
  COMMISSION: 'success',
  COMMISSION_VOID: 'danger',
  PAYOUT: 'info',
  PAYOUT_CANCEL: 'warning',
  ADJUSTMENT: 'neutral',
};

const signed = (minor: number) => `${minor > 0 ? '+' : minor < 0 ? '−' : ''}${rupees(Math.abs(minor))}`;

export function WalletTab({ influencer: i }: { influencer: InfluencerDetail }) {
  const [page, setPage] = React.useState(1);
  const [adjusting, setAdjusting] = React.useState(false);
  const query = useInfluencerWallet(i.id, page);
  const w = query.data;
  if (query.isLoading) return <LoadingState label="Loading the wallet…" />;
  if (query.isError || !w) return <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />;
  const s = w.summary;
  return (
    <>
      <MetricBand columns={4}>
        <MetricCard icon={Wallet} tone="warning" label="Balance" value={rupees(s.balanceMinor)} hint="What we owe them in all" />
        <MetricCard icon={Clock} tone="info" label="On hold" value={rupees(s.onHoldMinor)} hint="Still inside the refund window" />
        <MetricCard
          icon={HandCoins}
          tone="primary"
          label="Payable now"
          value={rupees(s.payableMinor)}
          hint={s.openAdjustmentsMinor !== 0 ? `${signed(s.openAdjustmentsMinor)} of adjustments included` : 'The next payout pays this'}
        />
        <MetricCard icon={HandCoins} tone="success" label="Earned · paid out" value={rupees(s.earnedMinor)} hint={`${rupees(s.paidOutMinor)} paid out`} />
      </MetricBand>
      <SectionCard
        title="Wallet entries"
        flush
        actions={
          i.archivedAt ? null : (
            <Button size="sm" onClick={() => setAdjusting(true)}>
              <CirclePlus /> Add or take an amount
            </Button>
          )
        }
      >
        {w.items.length === 0 ? (
          <EmptyState title="Nothing in the wallet yet" description="Commission is added when someone pays with their code." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>When</TH>
                  <TH>Entry</TH>
                  <TH>For</TH>
                  <TH align="right">Amount</TH>
                  <TH align="right">Balance</TH>
                </tr>
              </THead>
              <tbody>
                {w.items.map((e) => (
                  <TR key={e.id}>
                    <TD className="whitespace-nowrap text-[12px] text-fg-muted">
                      {formatDateTime(e.createdAt)}
                      <span className="block text-[11.5px]">{e.createdBy}</span>
                    </TD>
                    <TD>
                      <Badge tone={TONE[e.kind]}>{WALLET_KIND_LABEL[e.kind]}</Badge>
                      {e.kind === 'ADJUSTMENT' ? (
                        <span className="mt-0.5 block text-[11.5px] text-fg-muted">{e.settledPayoutId ? 'Paid out' : 'Waiting for the next payout'}</span>
                      ) : null}
                    </TD>
                    <TD className="max-w-72 text-[12.5px]">
                      {e.sale ? <span className="font-mono font-semibold">{e.sale.couponCode}</span> : null}
                      {e.payout ? <span className="font-mono">{e.payout.reference}</span> : null}
                      {e.note && e.note !== e.sale?.couponCode && e.note !== e.payout?.reference ? (
                        <span className="block truncate text-fg-muted" title={e.note}>
                          {e.note}
                        </span>
                      ) : null}
                    </TD>
                    <TD align="right" className={`tabular whitespace-nowrap font-semibold ${e.amountMinor < 0 ? 'text-danger' : 'text-success'}`}>
                      {signed(e.amountMinor)}
                    </TD>
                    <TD align="right" className="tabular whitespace-nowrap">
                      {rupees(e.balanceMinor)}
                    </TD>
                  </TR>
                ))}
              </tbody>
            </Table>
            {w.total > w.limit ? <Pagination page={page} limit={w.limit} total={w.total} onPage={setPage} /> : null}
          </>
        )}
      </SectionCard>
      {adjusting ? <AdjustDialog influencer={i} onClose={() => setAdjusting(false)} /> : null}
    </>
  );
}

function AdjustDialog({ influencer: i, onClose }: { influencer: InfluencerDetail; onClose: () => void }) {
  const adjust = useAdjustWallet();
  const [direction, setDirection] = React.useState<'add' | 'take'>('add');
  const [amount, setAmount] = React.useState('');
  const [note, setNote] = React.useState('');
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const paise = toPaise(amount);
  const ready = paise !== null && !Number.isNaN(paise) && paise > 0 && note.trim().length > 0;

  function submit() {
    if (!ready || adjust.isPending) return;
    setErrors({});
    adjust.mutate(
      { id: i.id, amountMinor: direction === 'add' ? paise : -paise, note: note.trim() },
      {
        onSuccess: onClose,
        onError: (err) => {
          const parts = formErrors(err, 'Could not save the adjustment. Please try again.');
          setErrors(parts.fields);
          if (parts.message) toast.error(parts.message);
        },
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow={i.name} title="Add or take an amount" description="A bonus, a correction, or commission to recover. It is paid (or taken) with their next payout.">
        <div className="space-y-4">
          <Segmented
            aria-label="Add or take"
            value={direction}
            onChange={setDirection}
            options={[
              { value: 'add', label: 'Add to what we owe' },
              { value: 'take', label: 'Take from it' },
            ]}
          />
          <Field label="Amount (₹)" htmlFor="adjust-amount" required error={errors.amountMinor}>
            <Input id="adjust-amount" inputMode="decimal" autoFocus value={amount} placeholder="500" onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Reason" htmlFor="adjust-note" required hint="Shown in the wallet and kept in the audit trail." error={errors.note}>
            <Textarea id="adjust-note" rows={3} maxLength={300} value={note} placeholder={direction === 'add' ? 'Launch bonus for the December reel' : 'Commission on a refund after payout'} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button onClick={onClose} disabled={adjust.isPending}>
              Cancel
            </Button>
            <Button variant="primary" disabled={!ready} loading={adjust.isPending} onClick={submit}>
              {direction === 'add' ? <CirclePlus /> : <CircleMinus />} {direction === 'add' ? 'Add' : 'Take'} {ready ? rupees(paise) : ''}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
