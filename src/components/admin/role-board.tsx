'use client';

/**
 * Cards of roles with a switch per permission (Callvcal's RolesView and RoleTemplatesView, which
 * are one page twice). Both Role and Store Role Templates render this; they differ only in words
 * and in which role is locked.
 */

import * as React from 'react';
import { Check, Plus, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Note } from '@/components/admin/chips';
import { PageShell } from '@/components/shell/page-shell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Toggle } from '@/components/ui/toggle';
import type { RoleBoard as Board, RoleCard as Role } from '@/lib/api/types';
import { describeError, formErrors } from '@/lib/describe-error';
import { displayText } from '@/lib/format';
import { useCreateRole, useDeleteRole, useRoleBoard, useSaveRole, type RoleKind } from '@/lib/hooks/admin-management';

export interface RoleBoardWords {
  title: string;
  subtitle: string;
  note: React.ReactNode;
  /** "role" / "template". */
  noun: string;
  addTitle: string;
  addHint: string;
  placeholder: string;
  deleteHint: string;
}

const isLocked = (r: Role) => Boolean(r.isSuperAdmin || r.isOwner);

export function RoleBoard({ kind, words }: { kind: RoleKind; words: RoleBoardWords }) {
  const [deleted, setDeleted] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  const query = useRoleBoard(kind, deleted);
  const board = query.data;

  return (
    <PageShell title={words.title} subtitle={words.subtitle}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Note>{deleted ? `Deleted ${words.noun}s. Restoring one puts it back as it was.` : words.note}</Note>
        <div className="flex shrink-0 items-center gap-2">
          <Button aria-pressed={deleted} onClick={() => setDeleted(!deleted)}>
            {deleted ? `Back to ${words.noun}s` : 'Deleted'}
          </Button>
          {!deleted ? (
            <Button variant="primary" onClick={() => setAdding(true)}>
              <Plus /> Add {words.noun}
            </Button>
          ) : null}
        </div>
      </div>

      {query.isLoading ? (
        <Card>
          <LoadingState label={`Loading ${words.noun}s…`} />
        </Card>
      ) : query.isError ? (
        <Card>
          <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
        </Card>
      ) : !board || board.roles.length === 0 ? (
        <Card>
          <EmptyState title={deleted ? `No deleted ${words.noun}s` : `No ${words.noun}s`} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {board.roles.map((r) => (
            <RoleCard key={r.id} kind={kind} role={r} permissions={board.permissions} words={words} />
          ))}
        </div>
      )}

      {adding ? <AddRoleDialog kind={kind} words={words} onClose={() => setAdding(false)} /> : null}
    </PageShell>
  );
}

function RoleCard({ kind, role, permissions, words }: { kind: RoleKind; role: Role; permissions: Board['permissions']; words: RoleBoardWords }) {
  const save = useSaveRole(kind);
  const remove = useDeleteRole(kind);
  // Only the changes not saved yet; null means the card shows what the server holds.
  const [draft, setDraft] = React.useState<string[] | null>(null);
  const [asking, setAsking] = React.useState(false);

  const locked = isLocked(role) || role.deletedAt !== null;
  const granted = draft ?? role.permissions;
  const toggle = (key: string) => {
    const next = granted.includes(key) ? granted.filter((k) => k !== key) : [...granted, key];
    const same = next.length === role.permissions.length && next.every((k) => role.permissions.includes(k));
    setDraft(same ? null : next);
  };
  const name = displayText(role.name);

  return (
    <Card data-role={role.key} className="p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px]" style={{ background: `${role.color}1f`, color: role.color }}>
            <ShieldCheck size={16} />
          </span>
          <div className="min-w-0">
            <h2
              className="flex items-center gap-1.5 text-[14px] font-extrabold tracking-tight"
              style={{ color: `color-mix(in srgb, ${role.color} 80%, var(--fg))` }}
            >
              <span className="truncate">{name}</span>
              {role.isSystem ? (
                <span className="rounded-[6px] bg-surface-sunken px-1 py-0.5 text-[9px] font-bold uppercase text-fg-muted">built-in</span>
              ) : null}
            </h2>
            {role.description ? <p className="truncate text-[11.5px] text-fg-muted">{displayText(role.description)}</p> : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {draft ? (
            <>
              <Button size="sm" onClick={() => setDraft(null)} disabled={save.isPending}>
                Undo
              </Button>
              <Button
                size="sm"
                variant="primary"
                loading={save.isPending}
                onClick={() => save.mutate({ id: role.id, permissions: draft }, { onSuccess: () => setDraft(null) })}
              >
                Save
              </Button>
            </>
          ) : null}
          {role.deletedAt ? (
            <Button size="sm" loading={remove.isPending} onClick={() => remove.mutate({ id: role.id, restore: true })}>
              <RotateCcw /> Restore
            </Button>
          ) : !role.isSystem ? (
            <Button size="icon" variant="dangerGhost" aria-label={`Delete ${name}`} onClick={() => setAsking(true)}>
              <Trash2 />
            </Button>
          ) : null}
          <span className="tabular rounded-full bg-surface-sunken px-2 py-0.5 text-[11px] font-bold text-fg-muted">
            {granted.length}/{permissions.length}
          </span>
        </div>
      </div>

      <div className="divide-y divide-border">
        {permissions.map((p) => {
          const on = granted.includes(p.key);
          return (
            <div key={p.key} className="flex items-center justify-between gap-3 py-2">
              <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-fg" title={p.description}>
                {locked && on ? <Check size={12} className="text-success" /> : null}
                {p.label}
              </span>
              <Toggle checked={on} disabled={locked || save.isPending} onChange={() => toggle(p.key)} label={`${name}: ${p.label}`} />
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`Delete ${name}?`}
        description={words.deleteHint}
        confirmLabel={`Delete ${words.noun}`}
        tone="danger"
        loading={remove.isPending}
        onConfirm={() => remove.mutate({ id: role.id, restore: false }, { onSettled: () => setAsking(false) })}
      />
    </Card>
  );
}

function AddRoleDialog({ kind, words, onClose }: { kind: RoleKind; words: RoleBoardWords; onClose: () => void }) {
  const create = useCreateRole(kind);
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const ready = name.trim().length >= 2;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || create.isPending) return;
    setFields({});
    create.mutate(
      { name: name.trim(), ...(description.trim() ? { description: description.trim() } : {}) },
      {
        onSuccess: onClose,
        onError: (err) => {
          const parts = formErrors(err, `Could not add the ${words.noun}. Please try again.`);
          setFields(parts.fields);
          if (parts.message) toast.error(parts.message);
        },
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow={words.title} title={words.addTitle} description={words.addHint}>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Name" htmlFor="role-name" required error={fields.name}>
            <Input id="role-name" autoFocus value={name} maxLength={60} placeholder={words.placeholder} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Description" htmlFor="role-description" error={fields.description} hint="Optional.">
            <Input id="role-description" value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" onClick={onClose} disabled={create.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!ready} loading={create.isPending}>
              Add {words.noun}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
