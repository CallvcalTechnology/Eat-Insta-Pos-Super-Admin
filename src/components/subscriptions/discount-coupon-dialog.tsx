'use client';

/**
 * Add or edit one of our discount coupons (pos-backend D77): a code (fixed once made), a percentage
 * or an amount off the one-time payment's selling price, optional start and end, an optional use
 * limit and a note. The preview prices it against the one-time payment as the server will.
 */

import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { rupees } from '@/lib/analytics/format';
import type { DiscountCoupon, DiscountCouponKind } from '@/lib/api/types';
import { formErrors } from '@/lib/describe-error';
import { amountAfter, DISCOUNT_KINDS } from '@/lib/discount-coupons';
import { dateTimeLocal } from '@/lib/format';
import { useOneTimePayment, useSaveDiscountCoupon } from '@/lib/hooks/subscriptions';
import { fromPaise, toPaise } from '@/lib/marketing';

const CODE = /^[A-Z0-9]{4,20}$/;

/** A datetime-local box's value as an ISO instant; null when blank, undefined when unreadable. */
function instant(value: string): string | null | undefined {
  if (value.trim() === '') return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function DiscountCouponDialog({ coupon, onClose }: { coupon: DiscountCoupon | null; onClose: () => void }) {
  const save = useSaveDiscountCoupon();
  const oneTime = useOneTimePayment();
  const [code, setCode] = React.useState(coupon?.code ?? '');
  const [kind, setKind] = React.useState<DiscountCouponKind>(coupon?.kind ?? 'PERCENT');
  const [pct, setPct] = React.useState(coupon?.percentOff != null ? String(coupon.percentOff) : '');
  const [amount, setAmount] = React.useState(coupon?.amountOffMinor != null ? fromPaise(coupon.amountOffMinor) : '');
  const [from, setFrom] = React.useState(coupon?.validFrom ? dateTimeLocal(new Date(coupon.validFrom)) : '');
  const [to, setTo] = React.useState(coupon?.validTo ? dateTimeLocal(new Date(coupon.validTo)) : '');
  const [limit, setLimit] = React.useState(coupon?.maxUses != null ? String(coupon.maxUses) : '');
  const [note, setNote] = React.useState(coupon?.note ?? '');
  const [fields, setFields] = React.useState<Record<string, string>>({});

  const codeText = code.trim().toUpperCase();
  const codeOk = coupon !== null || CODE.test(codeText);
  const pctText = pct.trim().replace(/%$/, '');
  const pctValue = /^\d{1,2}(\.\d{1,2})?$/.test(pctText) ? Number(pctText) : Number.NaN;
  const pctOk = kind !== 'PERCENT' || (pctValue > 0 && pctValue < 100);
  const amountMinor = toPaise(amount);
  const amountOk = kind !== 'AMOUNT' || (amountMinor !== null && !Number.isNaN(amountMinor) && amountMinor >= 100);
  const fromIso = instant(from);
  const toIso = instant(to);
  const windowOk = fromIso !== undefined && toIso !== undefined && !(fromIso && toIso && fromIso >= toIso);
  const limitValue = limit.trim() === '' ? null : /^\d{1,7}$/.test(limit.trim()) ? Number(limit.trim()) : Number.NaN;
  const limitOk = limitValue === null || (Number.isInteger(limitValue) && limitValue > 0);
  const ready = codeOk && pctOk && amountOk && windowOk && limitOk;

  const price = oneTime.data?.priceMinor ?? null;
  const value = kind === 'PERCENT' ? pctValue : (amountMinor ?? Number.NaN);
  const preview = price !== null && ready ? amountAfter(price, kind, value) : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || save.isPending) return;
    setFields({});
    save.mutate(
      {
        id: coupon?.id,
        body: {
          code: codeText,
          kind,
          percentOff: kind === 'PERCENT' ? pctValue : null,
          amountOffMinor: kind === 'AMOUNT' ? amountMinor : null,
          validFrom: fromIso ?? null,
          validTo: toIso ?? null,
          maxUses: limitValue,
          note: note.trim() || null,
        },
      },
      {
        onSuccess: onClose,
        onError: (err) => {
          const parts = formErrors(err, 'Could not save. Please try again.');
          setFields(parts.fields);
          if (parts.message) toast.error(parts.message);
        },
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="md"
        eyebrow="Discount coupons"
        title={coupon ? `Edit ${coupon.code}` : 'Add coupon'}
        footer={
          <>
            <Button onClick={onClose} disabled={save.isPending}>
              Cancel
            </Button>
            <Button type="submit" form="discount-coupon-form" variant="primary" disabled={!ready} loading={save.isPending}>
              {coupon ? 'Save' : 'Add coupon'}
            </Button>
          </>
        }
      >
        <form id="discount-coupon-form" onSubmit={submit} noValidate className="space-y-4">
          <Field
            label="Code"
            htmlFor="dc-code"
            required
            error={fields.code ?? (code.trim() !== '' && !codeOk ? '4 to 20 letters and digits' : undefined)}
            hint={coupon ? 'A code cannot change: archive this one and add a new code instead.' : 'What the owner types. 4 to 20 letters and digits; not an influencer\'s code.'}
          >
            <Input
              id="dc-code"
              autoFocus={coupon === null}
              autoComplete="off"
              maxLength={20}
              disabled={coupon !== null}
              className="font-mono uppercase"
              placeholder="LAUNCH50"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Discount type" htmlFor="dc-kind" required error={fields.kind}>
              <Select id="dc-kind" value={kind} onValueChange={(v) => setKind(v as DiscountCouponKind)} options={DISCOUNT_KINDS} />
            </Field>
            {kind === 'PERCENT' ? (
              <Field
                label="Percent off"
                htmlFor="dc-percent"
                required
                error={fields.percentOff ?? (pct.trim() !== '' && !pctOk ? 'More than 0 and less than 100' : undefined)}
              >
                <Input id="dc-percent" inputMode="decimal" autoComplete="off" placeholder="25" value={pct} onChange={(e) => setPct(e.target.value)} />
              </Field>
            ) : (
              <Field
                label="Amount off (₹)"
                htmlFor="dc-amount"
                required
                error={fields.amountOffMinor ?? (amount.trim() !== '' && !amountOk ? 'At least ₹1, like 500 or 499.50' : undefined)}
              >
                <Input id="dc-amount" inputMode="decimal" autoComplete="off" placeholder="1000" value={amount} onChange={(e) => setAmount(e.target.value)} />
              </Field>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Starts" htmlFor="dc-from" error={fields.validFrom} hint="Blank: works now.">
              <Input id="dc-from" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
            </Field>
            <Field
              label="Ends"
              htmlFor="dc-to"
              error={fields.validTo ?? (windowOk ? undefined : 'Must be after the start')}
              hint="Blank: never ends."
            >
              <Input id="dc-to" type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="Use limit"
              htmlFor="dc-limit"
              error={fields.maxUses ?? (limitOk ? undefined : 'A whole number above zero')}
              hint="Paid purchases with it. Blank: no limit."
            >
              <Input id="dc-limit" inputMode="numeric" autoComplete="off" placeholder="No limit" value={limit} onChange={(e) => setLimit(e.target.value)} />
            </Field>
            <Field label="Note" htmlFor="dc-note" error={fields.note} hint="For us only, e.g. the campaign.">
              <Input id="dc-note" autoComplete="off" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </div>
          <p className="rounded-[10px] border border-border bg-surface-muted px-3 py-2 text-[12.5px] text-fg-muted" aria-live="polite">
            {price === null
              ? 'Create the one-time payment in Admin Settings to see what this leaves to pay.'
              : preview
                ? (
                    <>
                      On the {rupees(price)} selling price, the owner pays <span className="font-semibold text-fg">{rupees(preview.amountMinor)}</span>{' '}
                      ({rupees(preview.discountMinor)} off).
                    </>
                  )
                : `The selling price is ${rupees(price)}. A coupon never leaves less than ₹1 to pay.`}
          </p>
        </form>
      </DialogContent>
    </Dialog>
  );
}
