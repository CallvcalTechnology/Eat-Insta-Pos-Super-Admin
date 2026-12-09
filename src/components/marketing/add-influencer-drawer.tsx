'use client';

/** Add influencer: a creator for the research list (the Add user drawer's frame). */

import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import type { InfluencerDetail } from '@/lib/api/types';
import { formErrors } from '@/lib/describe-error';
import { useAddInfluencer, useUpdateInfluencer } from '@/lib/hooks/marketing';
import { ProfileFields, profileDraft, profileInput, type ProfileDraft } from './profile-form';

/** Adds one, or edits `influencer`'s research fields when given. */
export function InfluencerDrawer({
  influencer,
  onClose,
  onSaved,
}: {
  influencer?: InfluencerDetail;
  onClose: () => void;
  onSaved?: (record: InfluencerDetail) => void;
}) {
  const add = useAddInfluencer();
  const update = useUpdateInfluencer();
  const busy = add.isPending || update.isPending;
  const [draft, setDraft] = React.useState<ProfileDraft>(() => profileDraft(influencer));
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  function change(next: Partial<ProfileDraft>) {
    setDraft((d) => ({ ...d, ...next }));
    const touched = Object.keys(next);
    if (touched.some((k) => errors[k])) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !touched.includes(k))));
  }

  function submit() {
    if (busy) return;
    const read = profileInput(draft);
    if ('errors' in read) return setErrors(read.errors);
    setErrors({});
    const done = {
      onSuccess: (record: InfluencerDetail) => {
        onClose();
        onSaved?.(record);
      },
      onError: (err: unknown) => {
        const parts = formErrors(err, 'Could not save the influencer. Please try again.');
        setErrors(parts.fields);
        if (parts.message) toast.error(parts.message);
      },
    };
    if (influencer) update.mutate({ id: influencer.id, change: read.input }, done);
    else add.mutate(read.input, done);
  }

  return (
    <Drawer
      open
      onOpenChange={(o) => !o && onClose()}
      title={influencer ? 'Edit profile' : 'Add influencer'}
      description={influencer ? influencer.name : 'A creator for the research list. Check their audience before reaching out.'}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" loading={busy} disabled={draft.name.trim() === ''} onClick={submit}>
            {influencer ? 'Save' : 'Add influencer'}
          </Button>
        </>
      }
    >
      <ProfileFields draft={draft} onChange={change} errors={errors} idPrefix="influencer" />
    </Drawer>
  );
}
