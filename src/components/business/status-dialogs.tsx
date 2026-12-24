'use client';

/**
 * Suspending and closing a business, said exactly. On the web both end its people's sign-in; for an app
 * business both deactivate its activation key (pos-backend D81): the cloud and the paid pages stop, and
 * billing never does. One component, used by the lists and by the business's own page, whose Activation
 * key tab opens Suspend as "Deactivate key".
 */

import { ReasonDialog } from '@/components/admin/reason-dialog';
import type { BusinessKind } from '@/lib/api/types';
import { businessName } from '@/lib/business';
import { useBusinessStatus } from '@/lib/hooks/business-management';

export type BusinessDialog = {
  change: 'SUSPEND' | 'CLOSE';
  business: { id: string; name: string; kind: BusinessKind; businessKey: string | null };
  /** Asked for from its key: the same switch, named after the key. */
  ofKey?: boolean;
};

/** What each kind loses, and what it keeps. */
const APP_STOPS =
  'Its sales upload, daily copy, cloud backup and the AI assistant stop at once. At the phone’s next check-in it tells its owner, and the pages locked for unpaid owners lock. No new phone can be set up with its key.';
const WORDS: Record<BusinessKind, { suspend: string; close: string; note: string[] }> = {
  APP: {
    suspend: `Its activation key is deactivated until you reactivate the business. ${APP_STOPS}`,
    close: 'I understand its activation key is deactivated, and its cloud and paid pages stop.',
    note: ['Billing, the menu, staff and printing go on: the app works without internet. Nothing is erased.', 'To stop the person signing in, block the user.'],
  },
  WEB: {
    suspend: 'Everyone in it is signed out of the web and Insights at once, until you reactivate it. Nothing is erased.',
    close: 'I understand everyone in it loses web and Insights access.',
    note: ['A store its owner runs in the app is a business of its own: it keeps billing and sending its sales. They may not be able to see those sales in Insights until this business is open again.'],
  },
};

export function BusinessStatusDialog({ dialog, onClose }: { dialog: BusinessDialog; onClose: () => void }) {
  const status = useBusinessStatus();
  const { change, business, ofKey } = dialog;
  const name = businessName(business);
  const words = WORDS[business.kind];
  const confirm = (reason: string) => status.mutate({ id: business.id, change, reason }, { onSuccess: onClose });
  const notes = words.note.map((n) => <p key={n}>{n}</p>);
  const suspend = ofKey ? 'Deactivate key' : 'Suspend business';
  return change === 'SUSPEND' ? (
    <ReasonDialog
      eyebrow={name}
      title={suspend}
      placeholder={ofKey ? 'Why is this key being deactivated?' : 'Why is this business being suspended?'}
      confirmLabel={suspend}
      loading={status.isPending}
      onClose={onClose}
      onConfirm={confirm}
    >
      <p>{words.suspend}</p>
      {notes}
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
      {business.kind === 'APP' ? <p>{APP_STOPS}</p> : null}
      {notes}
    </ReasonDialog>
  );
}
