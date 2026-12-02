'use client';

/**
 * Suspending and closing a business, said exactly: both end its people's sign-in on the web and in
 * Insights, and neither reaches into the app. One component, used by the lists and by the business's
 * own page.
 */

import { ReasonDialog } from '@/components/admin/reason-dialog';
import { displayText } from '@/lib/format';
import { useBusinessStatus } from '@/lib/hooks/business-management';

export type BusinessDialog = { change: 'SUSPEND' | 'CLOSE'; business: { id: string; name: string } };

const APP_NOTE = 'The app on their phones keeps billing and keeps uploading. To stop a store’s upload, open the store.';

export function BusinessStatusDialog({ dialog, onClose }: { dialog: BusinessDialog; onClose: () => void }) {
  const status = useBusinessStatus();
  const { change, business } = dialog;
  const name = displayText(business.name);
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
      <p>Everyone in it is signed out of the web and Insights at once, until you reactivate it. Nothing is erased.</p>
      <p>{APP_NOTE}</p>
    </ReasonDialog>
  ) : (
    <ReasonDialog
      eyebrow={name}
      title="Close business"
      placeholder="Duplicate account, owner asked to close…"
      acknowledge="I understand everyone in it loses web and Insights access."
      confirmLabel="Close business"
      loading={status.isPending}
      onClose={onClose}
      onConfirm={confirm}
    >
      <p>It leaves All Business and moves to Deleted Business. Nothing is erased, and you can restore it at any time.</p>
      <p>{APP_NOTE}</p>
    </ReasonDialog>
  );
}
