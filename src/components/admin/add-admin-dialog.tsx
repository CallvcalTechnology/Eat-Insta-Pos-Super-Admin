'use client';

/**
 * Adding an admin, two ways (Callvcal's "Add admin" and "Invite by email"; our people sign in by
 * mobile, so the invite is by mobile number):
 *  - `password`: a new account with an email and a password, handed over in person;
 *  - `mobile`: they sign in with a code sent to their number; an existing account keeps its name.
 */

import * as React from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { MIN_PASSWORD_LENGTH, type RoleCard } from '@/lib/api/types';
import { formErrors } from '@/lib/describe-error';
import { useAddAdmin } from '@/lib/hooks/admin-management';

export type AddMode = 'password' | 'mobile';

/** No look-alike characters, so it can be read out; 14 of them. */
function makePassword(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$%&*';
  // 60 characters: a byte under 240 maps evenly, so no character is likelier than another.
  let out = '';
  while (out.length < 14) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    if (byte! < 240) out += chars[byte! % chars.length];
  }
  return out;
}

export function AddAdminDialog({ mode, roles, onClose }: { mode: AddMode; roles: RoleCard[]; onClose: () => void }) {
  const add = useAddAdmin();
  const [name, setName] = React.useState('');
  const [login, setLogin] = React.useState('');
  const [password, setPassword] = React.useState('');
  // Never Super Admin by default: the least a role can do is not the first one listed.
  const [roleId, setRoleId] = React.useState(() => (roles.find((r) => !r.isSuperAdmin) ?? roles[0])?.id ?? '');
  const [fields, setFields] = React.useState<Record<string, string>>({});

  const byPassword = mode === 'password';
  const ready = name.trim().length >= 2 && login.trim() !== '' && roleId !== '' && (!byPassword || password.length >= MIN_PASSWORD_LENGTH);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || add.isPending) return;
    setFields({});
    const base = { name: name.trim(), roleId };
    add.mutate(byPassword ? { ...base, email: login.trim(), password } : { ...base, phone: login.trim() }, {
      onSuccess: onClose,
      onError: (err) => {
        const parts = formErrors(err, 'Could not add this admin. Please try again.');
        setFields(parts.fields);
        if (parts.message) toast.error(parts.message);
      },
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        eyebrow={byPassword ? 'Add admin' : 'Invite'}
        title={byPassword ? 'Add an admin directly' : 'Invite an admin'}
        description={byPassword ? 'Set a password now. Share it with them securely.' : 'They sign in with a code sent to their mobile.'}
      >
        <form onSubmit={submit} className="space-y-3">
          <Field label="Name" htmlFor="admin-name" required error={fields.name}>
            <Input id="admin-name" autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </Field>
          {byPassword ? (
            <Field label="Email" htmlFor="admin-email" required error={fields.email}>
              <Input id="admin-email" type="email" autoComplete="off" value={login} maxLength={200} onChange={(e) => setLogin(e.target.value)} />
            </Field>
          ) : (
            <Field label="Mobile number" htmlFor="admin-phone" required error={fields.phone} hint="No SMS is sent now. Tell them to sign in here with this number.">
              <Input
                id="admin-phone"
                type="tel"
                inputMode="tel"
                value={login}
                maxLength={24}
                placeholder="98765 43210"
                onChange={(e) => setLogin(e.target.value)}
              />
            </Field>
          )}
          <Field label="Role" htmlFor="admin-role" error={fields.roleId} hint={roles.find((r) => r.id === roleId)?.description ?? undefined}>
            <Select id="admin-role" value={roleId} onValueChange={setRoleId} options={roles.map((r) => ({ value: r.id, label: r.name }))} />
          </Field>
          {byPassword ? (
            <>
              <PasswordField value={password} onChange={setPassword} error={fields.password} />
              <div className="flex items-start gap-1.5 rounded-[10px] bg-primary-soft px-2.5 py-2 text-[11px] font-medium text-primary-soft-fg">
                <KeyRound size={13} className="mt-px shrink-0" />
                <span>They sign in with this email and password. Share the password securely; it is not shown again.</span>
              </div>
            </>
          ) : null}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" onClick={onClose} disabled={add.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!ready} loading={add.isPending}>
              {byPassword ? 'Create admin' : 'Add admin'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PasswordField({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  const [show, setShow] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const icon = 'rounded-[6px] p-1 text-fg-muted hover:text-fg';
  const tooShort = value !== '' && value.length < MIN_PASSWORD_LENGTH;
  return (
    <Field
      label="Password"
      htmlFor="admin-password"
      required
      error={error ?? (tooShort ? `Use at least ${MIN_PASSWORD_LENGTH} characters` : undefined)}
    >
      <div className="relative">
        <Input
          id="admin-password"
          type={show ? 'text' : 'password'}
          autoComplete="new-password"
          value={value}
          maxLength={200}
          placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
          className="pr-24 font-mono"
          onChange={(e) => {
            onChange(e.target.value);
            setCopied(false);
          }}
        />
        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
          <button
            type="button"
            aria-label="Generate a password"
            title="Generate"
            className={icon}
            onClick={() => {
              onChange(makePassword());
              setShow(true);
              setCopied(false);
            }}
          >
            <RefreshCw size={13} />
          </button>
          {value ? (
            <button
              type="button"
              aria-label="Copy the password"
              title="Copy"
              className={icon}
              onClick={() =>
                void navigator.clipboard.writeText(value).then(
                  () => setCopied(true),
                  () => toast.error('Could not copy. Select the password and copy it.'),
                )
              }
            >
              {copied ? <Check size={14} className="text-success" /> : <Copy size={14} />}
            </button>
          ) : null}
          <button type="button" aria-label={show ? 'Hide the password' : 'Show the password'} className={icon} onClick={() => setShow(!show)}>
            {show ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        </div>
      </div>
    </Field>
  );
}
