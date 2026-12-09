'use client';

/** Move an influencer along the pipeline. Partner is not offered: it comes from finishing onboarding. */

import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import type { InfluencerStage } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { useUpdateInfluencer } from '@/lib/hooks/marketing';
import { PICKABLE_STAGES, STAGES } from '@/lib/marketing';

export function StageDialog({
  influencer,
  onClose,
}: {
  influencer: { id: string; name: string; stage: InfluencerStage; onboarded: boolean };
  onClose: () => void;
}) {
  const update = useUpdateInfluencer();
  const [stage, setStage] = React.useState<InfluencerStage>(influencer.stage);
  // A partner who was paused may go back to Partner; anyone else gets there by onboarding.
  const options = influencer.onboarded ? STAGES : PICKABLE_STAGES;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        eyebrow="Influencer"
        title="Change stage"
        description={influencer.name}
        footer={
          <>
            <Button onClick={onClose} disabled={update.isPending}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={stage === influencer.stage}
              loading={update.isPending}
              onClick={() =>
                update.mutate({ id: influencer.id, change: { stage } }, { onSuccess: onClose, onError: (e) => toast.error(describeError(e)) })
              }
            >
              Save
            </Button>
          </>
        }
      >
        <Field
          label="Stage"
          htmlFor="influencer-stage"
          hint={influencer.onboarded ? 'Paused stops their codes; Partner turns them back on.' : 'To make them a partner, finish their onboarding.'}
        >
          <Select id="influencer-stage" value={stage} onValueChange={(v) => setStage(v as InfluencerStage)} options={options} />
        </Field>
      </DialogContent>
    </Dialog>
  );
}
