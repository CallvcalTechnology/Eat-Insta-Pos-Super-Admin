'use client';

// Blocking and deleting an account, said exactly. One component for the lists and the user's page.

import { ReasonDialog } from '@/components/admin/reason-dialog';
import { displayText } from '@/lib/format';
import { useUserStatus } from '@/lib/hooks/business-management';

export type UserDialog = { change: 'BLOCK' | 'DELETE'; user: { id: string; name: string } };

export function UserStatusDialog({ dialog, onClose }: { dialog: UserDialog; onClose: () => void }) {
  const status = useUserStatus();
  const { change, user } = dialog;
  const confirm = (reason: string) => status.mutate({ id: user.id, change, reason }, { onSuccess: onClose });
  return change === 'BLOCK' ? (
    <ReasonDialog
      eyebrow={displayText(user.name)}
      title="Block user"
      placeholder="Why is this account being blocked?"
      confirmLabel="Block user"
      loading={status.isPending}
      onClose={onClose}
      onConfirm={confirm}
    >
      <p>They are signed out of the web and Insights everywhere and cannot sign in until you unblock them.</p>
      <p>The app on their phone keeps billing and uploading.</p>
    </ReasonDialog>
  ) : (
    <ReasonDialog
      eyebrow={displayText(user.name)}
      title="Delete user"
      placeholder="Asked to be deleted, duplicate account…"
      acknowledge="I understand they can no longer sign in anywhere."
      confirmLabel="Delete user"
      loading={status.isPending}
      onClose={onClose}
      onConfirm={confirm}
    >
      <p>The account moves to Deleted Users and is signed out everywhere. Its mobile number and email stay held, and you can restore it.</p>
      <p>This does not erase their data. Erase an install or a store on its own page.</p>
    </ReasonDialog>
  );
}
