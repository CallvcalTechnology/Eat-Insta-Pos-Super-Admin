'use client';

/**
 * Onboard influencer: five steps, each saved on its own (Profile, Agreement, Payout & tax, Codes &
 * link, Kit & go-live). Finishing makes them a Partner, which is when their codes can work. A
 * partner's page opens the same steps to change their details.
 */

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Check, CircleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { DetailPage, SectionCard } from '@/components/frame/detail-page';
import { CodesForm } from '@/components/marketing/codes-form';
import { CouponTable } from '@/components/marketing/coupon-table';
import { ProfileFields, profileDraft, profileInput, type ProfileDraft } from '@/components/marketing/profile-form';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { InfluencerChange, InfluencerDetail } from '@/lib/api/types';
import { formErrors } from '@/lib/describe-error';
import { useAddInfluencer, useFinishOnboarding, useProgram, useUpdateInfluencer } from '@/lib/hooks/marketing';
import { cn } from '@/lib/utils';
import { AgreementStep } from './agreement-step';
import { LaunchStep } from './launch-step';
import { PayoutStep } from './payout-step';
import { missingOf, STEPS, stepDone, type StepId } from './steps';

const IDLE = { isLoading: false, isError: false, error: null, refetch: () => undefined };

export function OnboardingWizard({
  influencer,
  query,
  step,
}: {
  /** Null: a new influencer, made by saving the first step. */
  influencer: InfluencerDetail | null;
  query?: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  step: StepId;
}) {
  const router = useRouter();
  const program = useProgram();
  const add = useAddInfluencer();
  const update = useUpdateInfluencer();
  const finish = useFinishOnboarding();
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [profile, setProfile] = React.useState<ProfileDraft>(() => profileDraft(influencer));
  const [draft, setDraft] = React.useState<InfluencerChange | null>(null);
  const onDraft = React.useCallback((c: InfluencerChange | null) => setDraft(c), []);
  const i = influencer;
  const partner = i ? i.stage === 'PARTNER' || i.stage === 'PAUSED' : false;
  const at = STEPS.findIndex((s) => s.id === step);
  const href = (s: StepId) => (i ? `/influencers/${i.id}/onboard?step=${s}` : '/influencers/onboard');
  const go = (s: StepId) => {
    setErrors({});
    router.push(href(s));
  };
  const next = STEPS[at + 1]?.id;
  const busy = add.isPending || update.isPending || finish.isPending;

  const failed = (fallback: string) => (err: unknown) => {
    const parts = formErrors(err, fallback);
    setErrors(parts.fields);
    if (parts.message) toast.error(parts.message);
  };

  function save() {
    if (busy) return;
    // Starting onboarding moves a researched influencer to Onboarding; a partner keeps their stage.
    const stage = i && !partner && i.stage !== 'ONBOARDING' ? { stage: 'ONBOARDING' as const } : {};
    if (step === 'profile') {
      const read = profileInput(profile);
      if ('errors' in read) return setErrors(read.errors);
      // The profile step never moves the stage itself: onboarding does.
      const input = { ...read.input, stage: undefined };
      if (!i) {
        add.mutate({ ...input, stage: 'ONBOARDING' }, { onSuccess: (r) => router.replace(`/influencers/${r.id}/onboard?step=agreement`), onError: failed('Could not save. Please try again.') });
        return;
      }
      update.mutate({ id: i.id, change: { ...input, ...stage }, quiet: true }, { onSuccess: () => go('agreement'), onError: failed('Could not save. Please try again.') });
      return;
    }
    if (!i) return;
    if (step === 'codes') return next && go(next);
    if (!draft) return;
    update.mutate(
      { id: i.id, change: { ...draft, ...stage }, quiet: true },
      {
        onSuccess: () => {
          if (next) go(next);
          else toast.success('Saved');
        },
        onError: failed('Could not save. Please try again.'),
      },
    );
  }

  function finishNow() {
    if (!i) return;
    const done = () => finish.mutate(i.id, { onSuccess: () => router.push(`/influencers/${i.id}?tab=codes`), onError: failed('Could not finish onboarding.') });
    // Save the step's own fields first (the kit date), then finish.
    if (draft) update.mutate({ id: i.id, change: draft, quiet: true }, { onSuccess: done, onError: failed('Could not save. Please try again.') });
    else done();
  }

  const missing = i ? missingOf(i) : null;
  const allMissing = missing ? [...missing.agreement, ...missing.payout, ...missing.codes] : [];

  return (
    <DetailPage
      title={partner ? 'Partner details' : 'Onboard influencer'}
      subtitle={i?.name ?? 'A new influencer'}
      query={query ?? IDLE}
      loadingLabel="Loading the influencer…"
      actions={
        i ? (
          <Button onClick={() => router.push(`/influencers/${i.id}`)} disabled={busy}>
            {partner ? 'Back to their page' : 'Finish later'}
          </Button>
        ) : null
      }
    >
      <div className="grid gap-4 lg:grid-cols-[15rem_1fr]">
        <Card className="h-fit p-2">
          <ol aria-label="Onboarding steps">
            {STEPS.map((s, n) => {
              const done = i ? stepDone(i, s.id) : false;
              const current = s.id === step;
              const reachable = Boolean(i) || n === 0;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    disabled={!reachable || busy}
                    aria-current={current ? 'step' : undefined}
                    onClick={() => go(s.id)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-50',
                      current ? 'bg-primary-soft' : 'hover:bg-surface-muted',
                    )}
                  >
                    <span
                      className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                        done ? 'bg-success text-white' : current ? 'bg-primary text-primary-fg' : 'bg-surface-sunken text-fg-muted',
                      )}
                    >
                      {done ? <Check size={13} /> : n + 1}
                    </span>
                    <span className="min-w-0">
                      <span className={cn('block truncate text-[13px] font-semibold', current ? 'text-primary' : 'text-fg')}>{s.label}</span>
                      <span className="block truncate text-[11px] text-fg-muted">{s.hint}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </Card>

        <div className="min-w-0 space-y-4">
          <SectionCard title={`${at + 1}. ${STEPS[at]!.label}`} flush={step === 'profile' || (step === 'codes' && Boolean(i?.coupons.length))}>
            {step === 'profile' ? (
              <ProfileFields
                draft={profile}
                onChange={(c) => {
                  setProfile((d) => ({ ...d, ...c }));
                  setErrors({});
                }}
                errors={errors}
                showStage={false}
                idPrefix="onboard"
              />
            ) : !i ? null : step === 'agreement' ? (
              <AgreementStep key={i.id} influencer={i} program={program.data} errors={errors} onDraft={onDraft} />
            ) : step === 'payout' ? (
              <PayoutStep key={i.id} influencer={i} errors={errors} onDraft={onDraft} />
            ) : step === 'codes' ? (
              i.coupons.length > 0 ? (
                <CouponTable rows={i.coupons} />
              ) : (
                <CodesForm influencer={i} onDone={() => go('launch')} />
              )
            ) : (
              <LaunchStep key={i.id} influencer={i} program={program.data} errors={errors} onDraft={onDraft} />
            )}
          </SectionCard>

          {step === 'launch' && i && !partner && allMissing.length > 0 ? (
            <div className="flex items-start gap-2.5 rounded-[14px] border border-warning/30 bg-warning-soft px-4 py-3 text-[12.5px] text-warning">
              <CircleAlert size={15} className="mt-0.5 shrink-0" />
              <p>To finish: {allMissing.join(', ')}.</p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2">
            {at > 0 ? (
              <Button onClick={() => go(STEPS[at - 1]!.id)} disabled={busy}>
                Back
              </Button>
            ) : null}
            {step === 'codes' && i && i.coupons.length === 0 ? null : step === 'launch' && i && !partner ? (
              <>
                <Button onClick={save} disabled={busy || !draft}>
                  Save
                </Button>
                <Button variant="primary" disabled={allMissing.length > 0} loading={finish.isPending} onClick={finishNow}>
                  Finish onboarding
                </Button>
              </>
            ) : (
              <Button variant="primary" loading={add.isPending || update.isPending} disabled={step !== 'profile' && step !== 'codes' && !draft} onClick={save}>
                {next ? (step === 'codes' ? 'Continue' : 'Save and continue') : 'Save'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </DetailPage>
  );
}
