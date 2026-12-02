'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import type { AdminUser, RoleCard } from '@/lib/api/types';
import { displayText } from '@/lib/format';
import { useUpdateAdmin } from '@/lib/hooks/admin-management';

export function ChangeRoleDialog({ admin, roles, onClose }: { admin: AdminUser; roles: RoleCard[]; onClose: () => void }) {
  const update = useUpdateAdmin();
  const [roleId, setRoleId] = React.useState(admin.role.id);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow={displayText(admin.name)} title="Change admin role">
        <Field label="Admin role" htmlFor="change-role" hint={roles.find((r) => r.id === roleId)?.description ?? undefined}>
          <Select id="change-role" value={roleId} onValueChange={setRoleId} options={roles.map((r) => ({ value: r.id, label: r.name }))} />
        </Field>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={onClose} disabled={update.isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={update.isPending}
            disabled={roleId === admin.role.id}
            onClick={() => update.mutate({ id: admin.id, roleId }, { onSuccess: onClose })}
          >
            Save role
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
