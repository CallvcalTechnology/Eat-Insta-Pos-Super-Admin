'use client';

/**
 * Suspending and closing a business, said exactly. On the web both end its people's sign-in; for an
 * app business both stop its sales upload and cloud backup, and neither stops the phone billing. One
 * component, used by the lists and by the business's own page.
 */

import { ReasonDialog } from '@/components/admin/reason-dialog';
import type { BusinessKind } from '@/lib/api/types';
import { businessName } from '@/lib/business';
import { useBusinessStatus } from '@/lib/hooks/business-management';

export type BusinessDialog = { change: 'SUSPEND' | 'CLOSE'; business: { id: string; name: string; kind: BusinessKind; businessKey: string | null } };

/** What each kind loses, and what it keeps. */
const WORDS: Record<BusinessKind, { suspend: string; close: string; note: string }> = {
  APP: {
    suspend: 'Its sales upload and cloud backup stop until you reactivate it. Nothing is erased.',
    close: 'I understand its sales upload and cloud backup stop.',
    note: 'The phone can still bill: the app works without internet. To stop the person signing in, block the user.',
  },
  WEB: {
    suspend: 'Everyone in it is signed out of the web and Insights at once, until you reactivate it. Nothing is erased.',
    close: 'I understand everyone in it loses web and Insights access.',
    note: 'A store its owner runs in the app is a business of its own: it keeps billing and sending its sales. They may not be able to see those sales in Insights until this business is open again.',
  },
};

export function BusinessStatusDialog({ dialog, onClose }: { dialog: BusinessDialog; onClose: () => void }) {
  const status = useBusinessStatus();
  const { change, business } = dialog;
  const name = businessName(business);
  const words = WORDS[business.kind];
  const confirm = (reason: string) => status.mutate({ id: business.id, change, reason }, { onSuccess: onClose });
  return change === 'SUSPEND' ? (
    <ReasonDialog
      eyebrow={name}
      title="Suspend business"
      placeholder="Why is this business being suspended?"
      confirmLabel="Suspend business"
      loading={status.isPending}
      onClose={onClose}
      onConfirm={confirm}
    >
      <p>{words.suspend}</p>
      <p>{words.note}</p>
    </ReasonDialog>
  ) : (
    <ReasonDialog
      eyebrow={name}
      title="Close business"
      placeholder="Duplicate account, owner asked to close…"
      acknowledge={words.close}
      confirmLabel="Close business"
      loading={status.isPending}
      onClose={onClose}
      onConfirm={confirm}
    >
      <p>It leaves All Business and moves to Deleted Business. Nothing is erased, and you can restore it at any time.</p>
      <p>{words.note}</p>
    </ReasonDialog>
  );
}
