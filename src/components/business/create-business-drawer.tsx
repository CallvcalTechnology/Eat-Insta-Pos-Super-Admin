'use client';

/**
 * "Create business" (pos-backend D81), in the Add user drawer's frame: an app business for a user we
 * have or a new owner, with an activation key of its own to share. It is "not started" until a phone
 * uses that key; the owner's first Google sign-in there makes it theirs for good.
 */

import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Drawer } from '@/components/ui/drawer';
import { Field, FormSection } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { type PickedUser, PickedUserCard, UserPicker } from '@/components/users/user-picker';
import type { BusinessCreate } from '@/lib/api/types';
import { formErrors } from '@/lib/describe-error';
import { useBusinessTypes, useCreateBusiness } from '@/lib/hooks/business-management';

type OwnerKind = 'user' | 'new';

export function CreateBusinessDrawer({
  owner: fixed,
  onClose,
  onCreated,
}: {
  /** Whose business it is, on that user's own page; left out, the drawer asks. */
  owner?: PickedUser;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const create = useCreateBusiness();
  const types = useBusinessTypes();
  const [kind, setKind] = React.useState<OwnerKind>('user');
  const [picked, setPicked] = React.useState<PickedUser | null>(null);
  const [form, setForm] = React.useState({ ownerName: '', email: '', name: '', phone: '', note: '' });
  const [type, setType] = React.useState<string | null>(null);
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const busy = create.isPending;
  const user = fixed ?? picked;
  const owner: BusinessCreate['owner'] | null =
    fixed || kind === 'user'
      ? user && { userId: user.id }
      : form.ownerName.trim() && form.email.trim()
        ? { name: form.ownerName.trim(), email: form.email.trim() }
        : null;
  const ready = owner !== null && form.name.trim().length >= 2;

  // Only what the app has too: the server refuses the rest for an app business.
  const typeOptions = (types.data?.categories ?? []).flatMap((c) =>
    c.types.filter((t) => c.isActive && t.isActive && t.inApp).map((t) => ({ value: t.code, label: t.name, hint: c.name })),
  );

  const clear = (field: string) => setFields((prev) => Object.fromEntries(Object.entries(prev).filter(([f]) => f !== field)));

  function submit() {
    if (!owner || !ready || busy) return;
    const body: BusinessCreate = { owner, name: form.name.trim() };
    if (type) body.type = type;
    if (form.phone.trim()) body.phone = form.phone.trim();
    if (form.note.trim()) body.note = form.note.trim();
    setFields({});
    create.mutate(body, {
      onSuccess: ({ id }) => {
        onClose();
        onCreated(id);
      },
      onError: (err) => {
        const parts = formErrors(err, 'Could not create the business. Please try again.');
        // The owner's fields come as `owner.email` from the form check, and as `email` from the account itself.
        const of = parts.fields;
        const own = { email: of.email ?? of['owner.email'], ownerName: of['owner.name'], owner: of.owner ?? of['owner.userId'] };
        setFields(Object.fromEntries(Object.entries({ ...of, ...own }).filter((e): e is [string, string] => Boolean(e[1]))));
        if (parts.message) toast.error(parts.message);
      },
    });
  }

  /** The input or textarea of one text of the form, with its error. */
  const bind = (field: keyof typeof form) => ({
    id: `business-create-${field}`,
    value: form[field],
    'aria-invalid': Boolean(fields[field]),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
      clear(field);
    },
  });
  /** Enter in a one-line field creates it, as it adds the user in the Add user drawer. */
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    submit();
  };

  return (
    <Drawer
      open
      onOpenChange={(o) => !o && onClose()}
      title="Create business"
      description="A business in the Eatinsta app, with an activation key of its own. Share the key as a QR code or a WhatsApp message."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" loading={busy} disabled={!ready} onClick={submit}>
            Create business
          </Button>
        </>
      }
    >
      <FormSection title="Owner">
        {fixed ? null : (
          <Segmented
            aria-label="Owner"
            value={kind}
            onChange={(next) => {
              setKind(next);
              setFields({});
            }}
            options={[
              { value: 'user', label: 'A user we have' },
              { value: 'new', label: 'A new owner' },
            ]}
          />
        )}
        {fixed ? (
          <PickedUserCard user={fixed} />
        ) : kind === 'user' ? (
          <Field label="User" htmlFor="business-create-owner" required error={fields.owner} hint={picked ? undefined : 'Blocked and deleted users are not listed.'}>
            {picked ? (
              <PickedUserCard user={picked} onChange={() => setPicked(null)} />
            ) : (
              <UserPicker
                id="business-create-owner"
                invalid={Boolean(fields.owner)}
                onPick={(u) => {
                  setPicked(u);
                  clear('owner');
                }}
              />
            )}
          </Field>
        ) : (
          <>
            <Field label="Owner's name" htmlFor="business-create-ownerName" required error={fields.ownerName} hint="It names their account.">
              <Input {...bind('ownerName')} autoFocus maxLength={80} placeholder="Asha Rao" onKeyDown={onKeyDown} />
            </Field>
            <Field
              label="Google email"
              htmlFor="business-create-email"
              required
              error={fields.email}
              hint="The Google account they will verify with. Only this account can connect their store online."
            >
              <Input {...bind('email')} type="email" inputMode="email" maxLength={200} placeholder="owner@gmail.com" onKeyDown={onKeyDown} />
            </Field>
          </>
        )}
      </FormSection>

      <FormSection title="Business">
        <Field label="Business name" htmlFor="business-create-name" required error={fields.name} hint="It names the key too. The owner can change it on the phone.">
          <Input {...bind('name')} autoFocus={fixed !== undefined} maxLength={120} placeholder="Sharma Sweets" onKeyDown={onKeyDown} />
        </Field>
        <Field label="Type" htmlFor="business-create-type" error={fields.type} hint="Optional. The phone can choose it later.">
          <Combobox
            id="business-create-type"
            value={type}
            onChange={(code) => {
              setType(code);
              clear('type');
            }}
            options={typeOptions}
            placeholder={types.isLoading ? 'Loading…' : 'Choose a type'}
            searchPlaceholder="Search types…"
            emptyText={types.isError ? 'Could not load the types.' : 'Nothing matches.'}
            invalid={Boolean(fields.type)}
          />
        </Field>
        <Field label="Phone" htmlFor="business-create-phone" error={fields.phone} hint="Optional. An Indian mobile; it fills in the WhatsApp link.">
          <Input {...bind('phone')} type="tel" inputMode="tel" maxLength={24} placeholder="98765 43210" onKeyDown={onKeyDown} />
        </Field>
        <Field label="Note" htmlFor="business-create-note" error={fields.note} hint="Optional. For us only.">
          <Textarea {...bind('note')} maxLength={500} />
        </Field>
      </FormSection>
    </Drawer>
  );
}
