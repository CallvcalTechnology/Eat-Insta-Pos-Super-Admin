'use client';

/**
 * Adding an admin by the email address of their Google account (EATINSTA_O2_GOOGLE_ONLY_PLAN, O2-R1:
 * Google is the only way in). They are Invited until their first Google sign-in on that address.
 */

import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { RoleCard } from '@/lib/api/types';
import { formErrors } from '@/lib/describe-error';
import { useInviteAdmin } from '@/lib/hooks/admin-management';

export function AddAdminDialog({ roles, onClose }: { roles: RoleCard[]; onClose: () => void }) {
  const invite = useInviteAdmin();
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  // Never Super Admin by default: the least a role can do is not the first one listed.
  const [roleId, setRoleId] = React.useState(() => (roles.find((r) => !r.isSuperAdmin) ?? roles[0])?.id ?? '');
  const [fields, setFields] = React.useState<Record<string, string>>({});

  const ready = name.trim().length >= 2 && email.trim() !== '' && roleId !== '';

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || invite.isPending) return;
    setFields({});
    invite.mutate(
      { name: name.trim(), email: email.trim(), roleId },
      {
        onSuccess: onClose,
        onError: (err) => {
          const parts = formErrors(err, 'Could not add this admin. Please try again.');
          setFields(parts.fields);
          if (parts.message) toast.error(parts.message);
        },
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow="Admin users" title="Add an admin" description="They sign in with Google.">
        <form onSubmit={submit} className="space-y-3">
          <Field label="Name" htmlFor="admin-name" required error={fields.name}>
            <Input id="admin-name" autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field
            label="Google account email"
            htmlFor="admin-email"
            required
            error={fields.email}
            hint="No email is sent. Tell them to sign in here with this Google account."
          >
            <Input id="admin-email" type="email" autoComplete="off" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Role" htmlFor="admin-role" error={fields.roleId} hint={roles.find((r) => r.id === roleId)?.description ?? undefined}>
            <Select id="admin-role" value={roleId} onValueChange={setRoleId} options={roles.map((r) => ({ value: r.id, label: r.name }))} />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" onClick={onClose} disabled={invite.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!ready} loading={invite.isPending}>
              Add admin
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
