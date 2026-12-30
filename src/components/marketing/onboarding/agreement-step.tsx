'use client';

// Onboarding step 2: the commission they agreed to, when they signed, and the three terms.

import * as React from 'react';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { AgreementTerm, InfluencerChange, InfluencerDetail, ProgramSettings } from '@/lib/api/types';
import { rupees } from '@/lib/analytics/format';
import { AGREEMENT_TERMS, percent, toNumber } from '@/lib/marketing';

export function AgreementStep({
  influencer: i,
  program,
  errors,
  onDraft,
}: {
  influencer: InfluencerDetail;
  program: ProgramSettings | undefined;
  errors: Record<string, string>;
  /** The change this step would save, or null while it cannot be read. */
  onDraft: (change: InfluencerChange | null) => void;
}) {
  const tiers = program
    ? [
        { value: String(program.standardCommissionPercent), label: `Standard · ${percent(program.standardCommissionPercent)}` },
        { value: String(program.goodCommissionPercent), label: `Good performer · ${percent(program.goodCommissionPercent)}` },
        { value: String(program.premiumCommissionPercent), label: `Premium · ${percent(program.premiumCommissionPercent)}` },
      ]
    : [];
  const initialTier = i.commissionPercent === null ? (tiers[0]?.value ?? 'custom') : (tiers.find((t) => Number(t.value) === i.commissionPercent)?.value ?? 'custom');
  const [tier, setTier] = React.useState(initialTier);
  const [custom, setCustom] = React.useState(i.commissionPercent === null ? '' : String(i.commissionPercent));
  const [signedOn, setSignedOn] = React.useState(i.agreementSignedOn ?? '');
  const [ref, setRef] = React.useState(i.agreementRef ?? '');
  const [terms, setTerms] = React.useState<AgreementTerm[]>(i.agreedTerms);

  const rate = tier === 'custom' ? toNumber(custom) : Number(tier);
  const rateOk = rate !== null && !Number.isNaN(rate) && rate >= 0 && rate <= 100;

  React.useEffect(() => {
    onDraft(rateOk ? { commissionPercent: rate, agreementSignedOn: signedOn || null, agreementRef: ref.trim() || null, agreedTerms: terms } : null);
  }, [rate, rateOk, signedOn, ref, terms, onDraft]);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Commission" htmlFor="agree-tier" hint="Of each sale they bring: the amount paid after the discount, without GST, net of refunds.">
          <Select id="agree-tier" value={tier} onValueChange={setTier} options={[...tiers, { value: 'custom', label: 'Special agreement' }]} />
        </Field>
        {tier === 'custom' ? (
          <Field label="Agreed rate %" htmlFor="agree-custom" error={errors.commissionPercent ?? (custom && !rateOk ? 'A percentage from 0 to 100' : undefined)}>
            <Input id="agree-custom" inputMode="decimal" value={custom} placeholder="22.5" onChange={(e) => setCustom(e.target.value)} />
          </Field>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Agreement signed on" htmlFor="agree-date" error={errors.agreementSignedOn}>
          <Input id="agree-date" type="date" value={signedOn} onChange={(e) => setSignedOn(e.target.value)} />
        </Field>
        <Field label="Where the signed copy is" htmlFor="agree-ref" error={errors.agreementRef} hint="A Drive link or a file name.">
          <Input id="agree-ref" value={ref} maxLength={500} placeholder="https://drive.google.com/…" onChange={(e) => setRef(e.target.value)} />
        </Field>
      </div>
      <fieldset className="space-y-2.5">
        <legend className="mb-1 text-sm font-medium text-fg">They agreed to</legend>
        {AGREEMENT_TERMS.map((t) => (
          <label key={t.value} className="flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-border px-3 py-2.5">
            <input
              type="checkbox"
              className="mt-0.5 size-3.5 accent-[var(--primary)]"
              checked={terms.includes(t.value)}
              onChange={(e) => setTerms((prev) => (e.target.checked ? [...prev, t.value] : prev.filter((x) => x !== t.value)))}
            />
            <span>
              <span className="block text-[13px] font-semibold text-fg">{t.label}</span>
              <span className="block text-[12px] text-fg-muted">{t.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {program ? (
        <div className="rounded-[14px] bg-surface-muted px-4 py-3 text-[12.5px] leading-relaxed text-fg-muted">
          <p className="mb-1 font-semibold text-fg">The agreement should also say</p>
          <ul className="list-disc space-y-0.5 pl-4">
            <li>
              Their buyers get {percent(program.flashDiscountPercent)} off for {program.flashHours} hours after their content goes live, then {percent(program.creatorDiscountPercent)}, on the first payment for each business.
            </li>
            <li>Commission is held {program.holdDays} days for refunds, then paid monthly by UPI or bank transfer.</li>
            <li>
              TDS is deducted at {percent(program.tdsPercent)} once a financial year&apos;s commission passes {rupees(program.tdsThresholdMinor)} ({percent(program.tdsNoPanPercent)} without a PAN).
            </li>
            <li>GST-registered creators send an invoice with GST.</li>
          </ul>
        </div>
      ) : null}
    </div>
  );
}
