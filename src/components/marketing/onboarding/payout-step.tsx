'use client';

// Onboarding step 3: who we pay and how, and their tax details.

import * as React from 'react';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { AffiliatePayoutMethod, InfluencerChange, InfluencerDetail } from '@/lib/api/types';

export function PayoutStep({
  influencer: i,
  errors,
  onDraft,
}: {
  influencer: InfluencerDetail;
  errors: Record<string, string>;
  onDraft: (change: InfluencerChange | null) => void;
}) {
  const [legalName, setLegalName] = React.useState(i.legalName ?? i.name);
  const [pan, setPan] = React.useState(i.pan ?? '');
  const [gstin, setGstin] = React.useState(i.gstin ?? '');
  const [method, setMethod] = React.useState<AffiliatePayoutMethod>(i.payoutMethod ?? 'UPI');
  const [upiId, setUpiId] = React.useState(i.upiId ?? '');
  const [accountName, setAccountName] = React.useState(i.bankAccountName ?? '');
  const [accountNumber, setAccountNumber] = React.useState(i.bankAccountNumber ?? '');
  const [ifsc, setIfsc] = React.useState(i.bankIfsc ?? '');

  React.useEffect(() => {
    const t = (v: string) => v.trim() || null;
    onDraft({
      legalName: t(legalName),
      pan: t(pan),
      gstin: t(gstin),
      payoutMethod: method,
      upiId: method === 'UPI' ? t(upiId) : null,
      bankAccountName: method === 'BANK' ? t(accountName) : null,
      bankAccountNumber: method === 'BANK' ? t(accountNumber) : null,
      bankIfsc: method === 'BANK' ? t(ifsc) : null,
    });
  }, [legalName, pan, gstin, method, upiId, accountName, accountNumber, ifsc, onDraft]);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Legal name" htmlFor="pay-name" required error={errors.legalName} hint="As on their PAN.">
          <Input id="pay-name" value={legalName} maxLength={160} onChange={(e) => setLegalName(e.target.value)} />
        </Field>
        <Field label="PAN" htmlFor="pay-pan" required error={errors.pan} hint="Needed for TDS. Without it TDS is 20%.">
          <Input id="pay-pan" value={pan} maxLength={10} className="font-mono uppercase" placeholder="ABCDE1234F" onChange={(e) => setPan(e.target.value)} />
        </Field>
        <Field label="GSTIN" htmlFor="pay-gstin" error={errors.gstin} hint="Only if they are GST-registered: their invoices then add GST.">
          <Input id="pay-gstin" value={gstin} maxLength={15} className="font-mono uppercase" placeholder="Optional" onChange={(e) => setGstin(e.target.value)} />
        </Field>
        <Field label="Paid by" htmlFor="pay-method">
          <Select
            id="pay-method"
            value={method}
            onValueChange={(v) => setMethod(v as AffiliatePayoutMethod)}
            options={[
              { value: 'UPI', label: 'UPI' },
              { value: 'BANK', label: 'Bank transfer' },
            ]}
          />
        </Field>
      </div>
      {method === 'UPI' ? (
        <Field label="UPI ID" htmlFor="pay-upi" required error={errors.upiId}>
          <Input id="pay-upi" value={upiId} maxLength={100} className="font-mono" placeholder="name@okhdfcbank" onChange={(e) => setUpiId(e.target.value)} />
        </Field>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Account holder" htmlFor="pay-acc-name" required error={errors.bankAccountName}>
            <Input id="pay-acc-name" value={accountName} maxLength={160} onChange={(e) => setAccountName(e.target.value)} />
          </Field>
          <Field label="Account number" htmlFor="pay-acc-no" required error={errors.bankAccountNumber}>
            <Input id="pay-acc-no" inputMode="numeric" value={accountNumber} maxLength={30} className="font-mono" onChange={(e) => setAccountNumber(e.target.value)} />
          </Field>
          <Field label="IFSC" htmlFor="pay-ifsc" required error={errors.bankIfsc}>
            <Input id="pay-ifsc" value={ifsc} maxLength={11} className="font-mono uppercase" placeholder="HDFC0001234" onChange={(e) => setIfsc(e.target.value)} />
          </Field>
        </div>
      )}
      <p className="text-[12px] text-fg-muted">Only admins with Influencer marketing see these. Lists show the account&apos;s last four digits only.</p>
    </div>
  );
}
