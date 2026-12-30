'use client';

/**
 * Making an influencer's two codes and their link (onboarding step 4, and a record with none yet).
 * The codes are suggested from their name and the programme's discounts; both can be changed.
 */

import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { InfluencerDetail } from '@/lib/api/types';
import { formErrors } from '@/lib/describe-error';
import { useCreateCodes, useProgram } from '@/lib/hooks/marketing';
import { codeBase, slugFrom } from '@/lib/marketing';

export function CodesForm({ influencer, onDone }: { influencer: InfluencerDetail; onDone?: () => void }) {
  const program = useProgram();
  const create = useCreateCodes();
  const base = codeBase(influencer.name) || 'EATINSTA';
  const flashPct = Math.floor(program.data?.flashDiscountPercent ?? 30);
  const creatorPct = Math.floor(program.data?.creatorDiscountPercent ?? 10);
  const [flashCode, setFlash] = React.useState(`${base}${flashPct}`);
  const [creatorCode, setCreator] = React.useState(`${base}${creatorPct}`);
  const [linkSlug, setSlug] = React.useState(slugFrom(influencer.instagramHandle ?? influencer.youtubeHandle ?? influencer.name));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const edit = (set: (v: string) => void, field: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    set(e.target.value);
    if (errors[field]) setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== field)));
  };

  function submit() {
    create.mutate(
      { id: influencer.id, body: { flashCode: flashCode.trim().toUpperCase(), creatorCode: creatorCode.trim().toUpperCase(), linkSlug: linkSlug.trim().toLowerCase() } },
      {
        onSuccess: () => onDone?.(),
        onError: (err) => {
          const parts = formErrors(err, 'Could not make the codes. Please try again.');
          setErrors(parts.fields);
          if (parts.message) toast.error(parts.message);
        },
      },
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Launch code" htmlFor="code-flash" error={errors.flashCode} hint={program.data ? `${program.data.flashDiscountPercent}% off for the first ${program.data.flashHours} hours after go-live` : undefined}>
          <Input id="code-flash" value={flashCode} maxLength={20} className="font-mono uppercase" aria-invalid={Boolean(errors.flashCode)} onChange={edit(setFlash, 'flashCode')} />
        </Field>
        <Field label="Creator code" htmlFor="code-creator" error={errors.creatorCode} hint={program.data ? `${program.data.creatorDiscountPercent}% off after that` : undefined}>
          <Input id="code-creator" value={creatorCode} maxLength={20} className="font-mono uppercase" aria-invalid={Boolean(errors.creatorCode)} onChange={edit(setCreator, 'creatorCode')} />
        </Field>
      </div>
      <Field label="Link name" htmlFor="code-slug" error={errors.linkSlug} hint="Their affiliate link ends in /r/ and this. Small letters, digits and dashes.">
        <Input id="code-slug" value={linkSlug} maxLength={40} className="font-mono" aria-invalid={Boolean(errors.linkSlug)} onChange={edit(setSlug, 'linkSlug')} />
      </Field>
      <p className="text-[12px] text-fg-muted">Codes work on a business&apos;s first payment, and again for each new business the same owner opens. Commission is only for the owner&apos;s first purchase. Codes never work for the influencer&apos;s own account, and only while they are a partner.</p>
      <div className="flex justify-end">
        <Button variant="primary" loading={create.isPending} disabled={!flashCode.trim() || !creatorCode.trim() || !linkSlug.trim()} onClick={submit}>
          Make codes and link
        </Button>
      </div>
    </div>
  );
}
