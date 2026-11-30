'use client';

/**
 * "New key": pos-business's "New label" drawer (src/app/(app)/menu/labels at
 * ee9e134): one column, a Basics section, Cancel and the primary action in the
 * footer. The server checks everything again; a field it blames shows its own
 * sentence under that field.
 *
 * The name, phone and note stay on the server. The key itself carries none of
 * them (it travels over WhatsApp and may be screenshotted).
 */

import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, FormSection } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { formErrors } from '@/lib/describe-error';
import { useCreateKey } from '@/lib/hooks/keys';
import type { KeyCreate, KeyDetail } from '@/lib/api/types';

export function NewKeyDrawer({ onClose, onCreated }: { onClose: () => void; onCreated: (key: KeyDetail) => void }) {
  const create = useCreateKey();
  const [label, setLabel] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [note, setNote] = React.useState('');
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const busy = create.isPending;

  function submit() {
    const body: KeyCreate = { label: label.trim() };
    if (!body.label || busy) return;
    if (phone.trim()) body.phone = phone.trim();
    if (note.trim()) body.note = note.trim();
    setFields({});
    create.mutate(body, {
      onSuccess: (key) => {
        onClose();
        onCreated(key);
      },
      onError: (err) => {
        const parts = formErrors(err, 'Could not make the key. Please try again.');
        setFields(parts.fields);
        if (parts.message) toast.error(parts.message);
      },
    });
  }

  /** Enter in a one-line field makes the key, as Enter does in the label editor. */
  const onEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
  };

  const edit = (set: (v: string) => void, field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    set(e.target.value);
    if (fields[field]) {
      setFields((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  return (
    <Drawer
      open
      onOpenChange={(o) => !o && onClose()}
      title="New key"
      description="A signed key for one restaurant. You can share it as a QR code or a WhatsApp message."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" loading={busy} disabled={!label.trim()} onClick={submit}>
            Create key
          </Button>
        </>
      }
    >
      <FormSection title="Basics">
        <Field label="For" htmlFor="key-label" required error={fields.label} hint="The restaurant or person it is for. Only we see this.">
          <Input
            id="key-label"
            autoFocus
            value={label}
            maxLength={80}
            placeholder="Spice Route, Indiranagar"
            aria-invalid={Boolean(fields.label)}
            onChange={edit(setLabel, 'label')}
            onKeyDown={onEnter}
          />
        </Field>

        <Field label="Owner's phone" htmlFor="key-phone" error={fields.phone} hint="Optional. An Indian mobile; it fills in the WhatsApp link.">
          <Input
            id="key-phone"
            type="tel"
            inputMode="tel"
            value={phone}
            maxLength={24}
            placeholder="98765 43210"
            aria-invalid={Boolean(fields.phone)}
            onChange={edit(setPhone, 'phone')}
            onKeyDown={onEnter}
          />
        </Field>

        <Field label="Note" htmlFor="key-note" error={fields.note} hint="Optional. For us only.">
          <Textarea
            id="key-note"
            value={note}
            maxLength={500}
            aria-invalid={Boolean(fields.note)}
            onChange={edit(setNote, 'note')}
          />
        </Field>
      </FormSection>
    </Drawer>
  );
}
