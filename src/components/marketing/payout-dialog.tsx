'use client';

/**
 * Record payout: everything payable for one influencer (past its hold), paid in one transfer.
 * GST is added when they are GST-registered; TDS (194H) is suggested once the year's commission
 * passes the threshold. Both are the server's suggestion and can be changed for the accountant.
 */

import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { rupees } from '@/lib/analytics/format';
import type { AffiliatePayoutMethod, PayoutPreview } from '@/lib/api/types';
import { ApiError } from '@/lib/api/client';
import { describeError, formErrors } from '@/lib/describe-error';
import { formatCount } from '@/lib/format';
import { useCreatePayout, useInfluencers, usePayoutPreview } from '@/lib/hooks/marketing';
import { fromPaise, percent, toPaise, todayInIndia } from '@/lib/marketing';

export function PayoutDialog({ influencerId, onClose }: { influencerId?: string; onClose: () => void }) {
  const [picked, setPicked] = React.useState<string | null>(influencerId ?? null);
  const owing = useInfluencers({ owing: true, sort: 'name', limit: 200 });
  const preview = usePayoutPreview(picked);
  const options = (owing.data?.items ?? []).map((i) => ({ value: i.id, label: i.name, hint: rupees(i.stats.owedMinor) }));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md" eyebrow="Payouts" title="Record payout" description="After you have sent the money: this records it against the influencer's payable sales.">
        <div className="space-y-4">
          {influencerId ? null : (
            <Field label="Influencer" htmlFor="payout-influencer" hint={options.length === 0 && owing.data ? 'Nobody is owed commission right now.' : 'Influencers owed commission (on hold or payable).'}>
              <Select id="payout-influencer" value={picked ?? undefined} placeholder="Choose an influencer" onValueChange={setPicked} options={options} disabled={!owing.data} />
            </Field>
          )}
          {!picked ? null : preview.isLoading ? (
            <LoadingState label="Working out what is payable…" className="min-h-32 py-6" />
          ) : preview.isError || !preview.data ? (
            <ErrorState description={describeError(preview.error)} onRetry={() => void preview.refetch()} className="min-h-32 py-6" />
          ) : (
            <PayoutForm key={`${preview.data.influencer.id}-${preview.data.commissionMinor}`} preview={preview.data} onClose={onClose} onStale={() => void preview.refetch()} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PayoutForm({ preview: p, onClose, onStale }: { preview: PayoutPreview; onClose: () => void; onStale: () => void }) {
  const create = useCreatePayout();
  const [gst, setGst] = React.useState(fromPaise(p.gstMinor));
  const [tds, setTds] = React.useState(fromPaise(p.tdsMinor));
  const [method, setMethod] = React.useState<AffiliatePayoutMethod | 'none'>(p.influencer.payoutMethod ?? 'none');
  const [reference, setReference] = React.useState('');
  const [invoiceNo, setInvoiceNo] = React.useState('');
  const [paidOn, setPaidOn] = React.useState(todayInIndia());
  const [note, setNote] = React.useState('');
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const gstMinor = toPaise(gst) ?? 0;
  const tdsMinor = toPaise(tds) ?? 0;
  const net = p.commissionMinor + gstMinor - tdsMinor;
  const amountsOk = !Number.isNaN(gstMinor) && !Number.isNaN(tdsMinor) && net > 0;

  if (p.commissionMinor <= 0) {
    return (
      <p className="rounded-[10px] bg-surface-muted px-3 py-3 text-[13px] text-fg-muted">
        Nothing is payable for {p.influencer.name} yet. Commission becomes payable when its hold ends, so a refund can still cancel it.
      </p>
    );
  }

  function submit() {
    if (!amountsOk || !reference.trim() || create.isPending) return;
    setFields({});
    create.mutate(
      {
        influencerId: p.influencer.id,
        expectedCommissionMinor: p.commissionMinor,
        gstMinor,
        tdsMinor,
        method: method === 'none' ? null : method,
        reference: reference.trim(),
        invoiceNo: invoiceNo.trim() || null,
        paidOn,
        note: note.trim() || null,
      },
      {
        onSuccess: onClose,
        onError: (err) => {
          const parts = formErrors(err, 'Could not record the payout. Please try again.');
          setFields(parts.fields);
          if (parts.message) toast.error(parts.message);
          // The payable total moved (a hold ended, a refund): show the new one.
          if (err instanceof ApiError && err.code === 'CONFLICT') onStale();
        },
      },
    );
  }

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-[14px] border border-border px-4 py-3 text-[13px]">
        <dt className="text-fg-muted">Payable sales</dt>
        <dd className="tabular text-right font-semibold">{formatCount(p.saleCount)}</dd>
        {p.adjustmentsMinor !== 0 ? (
          <>
            <dt className="text-fg-muted">Wallet adjustments</dt>
            <dd className="tabular text-right font-semibold">{rupees(p.adjustmentsMinor)}</dd>
          </>
        ) : null}
        <dt className="text-fg-muted">Commission</dt>
        <dd className="tabular text-right font-semibold">{rupees(p.commissionMinor)}</dd>
        <dt className="text-fg-muted">Pay to</dt>
        <dd className="truncate text-right">{p.influencer.payTo ?? <span className="text-warning">No payout details — add them on their record</span>}</dd>
      </dl>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="GST on their invoice (₹)"
          htmlFor="payout-gst"
          error={fields.gstMinor}
          hint={p.influencer.gstin ? `GSTIN ${p.influencer.gstin}` : 'Not GST-registered: none.'}
        >
          <Input id="payout-gst" inputMode="decimal" value={gst} onChange={(e) => setGst(e.target.value)} />
        </Field>
        <Field
          label={`TDS (₹) · ${percent(p.tdsPercent)}`}
          htmlFor="payout-tds"
          error={fields.tdsMinor}
          hint={`194H. This year so far: ${rupees(p.year.commissionMinor)} paid, ${rupees(p.year.tdsMinor)} deducted; starts over ${rupees(p.year.thresholdMinor)}.${p.influencer.hasPan ? '' : ' No PAN: higher rate.'}`}
        >
          <Input id="payout-tds" inputMode="decimal" value={tds} onChange={(e) => setTds(e.target.value)} />
        </Field>
      </div>
      <div className="flex items-baseline justify-between rounded-[10px] bg-primary-soft px-4 py-2.5">
        <span className="text-[13px] font-semibold text-primary">Amount to send</span>
        <span className="tabular text-[17px] font-extrabold text-primary">{amountsOk ? rupees(net) : '—'}</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Paid by" htmlFor="payout-method">
          <Select
            id="payout-method"
            value={method}
            onValueChange={(v) => setMethod(v as AffiliatePayoutMethod | 'none')}
            options={[
              { value: 'UPI', label: 'UPI' },
              { value: 'BANK', label: 'Bank transfer' },
              { value: 'none', label: 'Other' },
            ]}
          />
        </Field>
        <Field label="Paid on" htmlFor="payout-date" error={fields.paidOn}>
          <Input id="payout-date" type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
        </Field>
        <Field label="Reference (UTR)" htmlFor="payout-ref" required error={fields.reference}>
          <Input id="payout-ref" value={reference} maxLength={100} className="font-mono" placeholder="UTR or UPI reference" onChange={(e) => setReference(e.target.value)} />
        </Field>
        <Field label="Their invoice no." htmlFor="payout-invoice" error={fields.invoiceNo}>
          <Input id="payout-invoice" value={invoiceNo} maxLength={60} placeholder="Optional" onChange={(e) => setInvoiceNo(e.target.value)} />
        </Field>
      </div>
      <Field label="Note" htmlFor="payout-note" error={fields.note}>
        <Input id="payout-note" value={note} maxLength={500} placeholder="Optional" onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button onClick={onClose} disabled={create.isPending}>
          Cancel
        </Button>
        <Button variant="primary" disabled={!amountsOk || !reference.trim()} loading={create.isPending} onClick={submit}>
          Record {amountsOk ? rupees(net) : 'payout'}
        </Button>
      </div>
    </div>
  );
}
