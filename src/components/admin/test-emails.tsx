'use client';

// Admin Settings → Test emails (pos-backend D83): addresses that sign in to the app with a fixed code set here, and
// get no mail. For store reviewers and our own testing. Adding one or changing its code needs the emailed confirm code
// (D76); the shell's dialog asks for it. An address that already has an account cannot be added.

import * as React from 'react';
import { FlaskConical, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Note } from '@/components/admin/chips';
import { Panel } from '@/components/admin/panel';
import { useMayChange } from '@/components/shell/shell-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import type { TestEmail } from '@/lib/api/types';
import { describeError, formErrors } from '@/lib/describe-error';
import { formatDateTime } from '@/lib/format';
import { useAddTestEmail, useRemoveTestEmail, useTestEmails, useUpdateTestEmail } from '@/lib/hooks/admin-management';

const SIX_DIGITS = /^\d{6}$/;

export function TestEmailsPanel() {
  const query = useTestEmails();
  const mayChange = useMayChange();
  const [editing, setEditing] = React.useState<TestEmail | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<TestEmail | null>(null);
  const remove = useRemoveTestEmail();
  const rows = query.data ?? [];

  return (
    <Panel icon={FlaskConical} title="Test emails" subtitle="These addresses sign in to the app with the fixed code you set here. No email is sent to them.">
      <Note className="mb-4">
        For app store reviewers and our own testing. Each address takes only its own code. Five wrong codes lock it for 15 minutes; saving its
        code again unlocks it. An address that already has an account cannot be added.
      </Note>
      {mayChange ? (
        <div className="mb-3 flex justify-end">
          <Button variant="primary" onClick={() => setEditing('new')}>
            <Plus /> Add test email
          </Button>
        </div>
      ) : null}
      {query.isLoading ? (
        <LoadingState label="Loading test emails…" />
      ) : query.isError ? (
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No test emails" description="Add one to give a reviewer a way in without a mailbox." />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Email</TH>
              <TH>Code</TH>
              <TH>Note</TH>
              <TH>Last sign-in</TH>
              {mayChange ? <TH align="right">Actions</TH> : null}
            </tr>
          </THead>
          <tbody>
            {rows.map((t) => (
              <TR key={t.id}>
                <TD>
                  <div className="font-semibold text-fg">{t.email}</div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {t.hasAccount ? <Badge tone="info">Has account</Badge> : <Badge>No account yet</Badge>}
                    {t.lockedUntil ? <Badge tone="warning">Locked until {formatDateTime(t.lockedUntil)}</Badge> : null}
                  </div>
                </TD>
                <TD>
                  {t.code ? (
                    <span className="tabular font-mono font-semibold tracking-widest">{t.code}</span>
                  ) : (
                    <Badge tone="danger">Set the code again</Badge>
                  )}
                </TD>
                <TD className="text-fg-muted">{t.note ?? '—'}</TD>
                <TD className="text-fg-muted">{t.lastUsedAt ? formatDateTime(t.lastUsedAt) : 'Never'}</TD>
                {mayChange ? (
                  <TD align="right">
                    <div className="flex justify-end gap-1">
                      <Button size="icon" variant="ghost" aria-label={`Change ${t.email}`} onClick={() => setEditing(t)}>
                        <Pencil />
                      </Button>
                      <Button size="icon" variant="dangerGhost" aria-label={`Remove ${t.email}`} onClick={() => setRemoving(t)}>
                        <Trash2 />
                      </Button>
                    </div>
                  </TD>
                ) : null}
              </TR>
            ))}
          </tbody>
        </Table>
      )}
      {editing ? <TestEmailDialog row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove this test email?"
        description={removing ? `${removing.email} will get emailed codes again, like any address. Its account stays.` : undefined}
        confirmLabel="Remove"
        tone="danger"
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
      />
    </Panel>
  );
}

function TestEmailDialog({ row, onClose }: { row: TestEmail | null; onClose: () => void }) {
  const add = useAddTestEmail();
  const update = useUpdateTestEmail();
  const [email, setEmail] = React.useState('');
  const [code, setCode] = React.useState(row?.code ?? '');
  const [note, setNote] = React.useState(row?.note ?? '');
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const pending = add.isPending || update.isPending;
  const codeChanged = row === null || code !== (row.code ?? '');
  const noteChanged = row !== null && note.trim() !== (row.note ?? '');
  const ready = SIX_DIGITS.test(code) && (row ? codeChanged || noteChanged : email.trim() !== '');

  const onError = (err: unknown) => {
    const parts = formErrors(err, 'Could not save this test email. Please try again.');
    setFields(parts.fields);
    if (parts.message) toast.error(parts.message);
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || pending) return;
    setFields({});
    if (row) {
      update.mutate(
        { id: row.id, body: { ...(codeChanged ? { code } : {}), ...(noteChanged ? { note: note.trim() || null } : {}) } },
        { onSuccess: onClose, onError },
      );
    } else {
      add.mutate({ email: email.trim(), code, note: note.trim() || null }, { onSuccess: onClose, onError });
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        eyebrow="Test emails"
        title={row ? 'Change test email' : 'Add a test email'}
        description={row ? row.email : 'This address will sign in with the code below. No email is sent to it.'}
      >
        <form onSubmit={submit} className="space-y-3">
          {row ? null : (
            <Field label="Email" htmlFor="test-email" required error={fields.email}>
              <Input id="test-email" type="email" autoFocus autoComplete="off" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} />
            </Field>
          )}
          <Field label="Code" htmlFor="test-code" required error={fields.code} hint="6 digits. It does not expire.">
            <Input
              id="test-code"
              inputMode="numeric"
              autoComplete="off"
              autoFocus={row !== null}
              className="font-mono tracking-widest sm:max-w-[10rem]"
              value={code}
              maxLength={6}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
          </Field>
          <Field label="Note" htmlFor="test-note" error={fields.note} hint="Who it is for, such as Apple review.">
            <Input id="test-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!ready} loading={pending}>
              {row ? 'Save' : 'Add test email'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
