'use client';

/**
 * When an influencer's content is published. The launch code works for the programme's launch
 * window from this moment, then the creator code takes over. Clearing it takes both codes off air.
 */

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useGoLive, useProgram } from '@/lib/hooks/marketing';

/** A Date as the value of a datetime-local box, in this browser's time. */
function localValue(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function GoLiveDialog({ influencer, onClose }: { influencer: { id: string; name: string; goesLiveAt: string | null }; onClose: () => void }) {
  const goLive = useGoLive();
  const program = useProgram();
  const [value, setValue] = React.useState(() => localValue(influencer.goesLiveAt ? new Date(influencer.goesLiveAt) : new Date()));
  const at = value ? new Date(value) : null;
  const ok = at !== null && !Number.isNaN(at.getTime());
  const hours = program.data?.flashHours ?? 24;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        eyebrow={influencer.name}
        title="Go-live time"
        footer={
          <>
            {influencer.goesLiveAt ? (
              <Button variant="dangerGhost" className="mr-auto" disabled={goLive.isPending} onClick={() => goLive.mutate({ id: influencer.id, at: null }, { onSuccess: onClose })}>
                Take codes off air
              </Button>
            ) : null}
            <Button onClick={onClose} disabled={goLive.isPending}>
              Cancel
            </Button>
            <Button variant="primary" disabled={!ok} loading={goLive.isPending} onClick={() => ok && goLive.mutate({ id: influencer.id, at: at.toISOString() }, { onSuccess: onClose })}>
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Their content goes live at" htmlFor="go-live-at" hint="Your time. Use the time the video or reel is published.">
            <div className="flex gap-2">
              <Input id="go-live-at" type="datetime-local" value={value} onChange={(e) => setValue(e.target.value)} />
              <Button type="button" onClick={() => setValue(localValue(new Date()))}>
                Now
              </Button>
            </div>
          </Field>
          <p className="rounded-[10px] bg-surface-muted px-3 py-2.5 text-[12.5px] text-fg-muted">
            The launch code works for the first {hours} hours from this time. The creator code works from then on.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
