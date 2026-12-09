// Onboarding's steps and when each counts as done. "Done" mirrors the server's check
// (missingForPartner in pos-backend src/modules/marketing/influencers.service.ts), so the rail
// and the Finish button agree with what the server will accept.

import type { InfluencerDetail } from '@/lib/api/types';

export const STEPS = [
  { id: 'profile', label: 'Profile', hint: 'Who they are and their audience' },
  { id: 'agreement', label: 'Agreement', hint: 'Commission and terms' },
  { id: 'payout', label: 'Payout & tax', hint: 'PAN, UPI or bank' },
  { id: 'codes', label: 'Codes & link', hint: 'Their two codes and link' },
  { id: 'launch', label: 'Kit & go-live', hint: 'Brief, kit, finish' },
] as const;

export type StepId = (typeof STEPS)[number]['id'];

export function missingOf(i: InfluencerDetail): Record<Exclude<StepId, 'profile' | 'launch'>, string[]> {
  const live = i.coupons.filter((c) => c.status !== 'RETIRED').map((c) => c.kind);
  const payoutOk = i.payoutMethod === 'UPI' ? Boolean(i.upiId) : i.payoutMethod === 'BANK' ? Boolean(i.bankAccountName && i.bankAccountNumber && i.bankIfsc) : false;
  return {
    agreement: [
      ...(i.commissionPercent === null ? ['Commission rate'] : []),
      ...(i.agreementSignedOn ? [] : ['Date the agreement was signed']),
      ...(i.agreedTerms.length < 3 ? ['All three terms'] : []),
    ],
    payout: [...(i.legalName ? [] : ['Legal name']), ...(i.pan ? [] : ['PAN']), ...(payoutOk ? [] : ['UPI ID or bank details'])],
    codes: live.includes('FLASH') && live.includes('CREATOR') && i.linkSlug ? [] : ['Their codes and link'],
  };
}

export function stepDone(i: InfluencerDetail, step: StepId): boolean {
  if (step === 'profile') return true;
  if (step === 'launch') return i.onboardedAt !== null;
  return missingOf(i)[step].length === 0;
}
