"use client";

/**
 * "Add user" (EATINSTA_O3 §6.6): the New key drawer's frame (pos-business's "New label" drawer at
 * ee9e134): one column, a Basics section, Cancel and the primary action in the footer. It makes
 * the account and its key together; the person claims the account on their first Google sign-in
 * with this email, so the email must be the Google account they will use.
 *
 * The key itself carries none of these details (it travels over WhatsApp and may be screenshotted).
 */

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { Field, FormSection } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { formErrors } from "@/lib/describe-error";
import { useAddUser } from "@/lib/hooks/business-management";
import type { UserAdd, UserDetail } from "@/lib/api/types";

export function AddUserDrawer({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: (user: UserDetail) => void;
}) {
  const add = useAddUser();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [note, setNote] = React.useState("");
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const busy = add.isPending;
  const ready = name.trim() !== "" && email.trim() !== "";

  function submit() {
    if (!ready || busy) return;
    const body: UserAdd = { name: name.trim(), email: email.trim() };
    if (phone.trim()) body.phone = phone.trim();
    if (note.trim()) body.note = note.trim();
    setFields({});
    add.mutate(body, {
      onSuccess: ({ user }) => {
        onClose();
        onAdded(user);
      },
      onError: (err) => {
        const parts = formErrors(
          err,
          "Could not add the user. Please try again.",
        );
        setFields(parts.fields);
        if (parts.message) toast.error(parts.message);
      },
    });
  }

  /** Enter in a one-line field adds the user, as Enter does in the label editor. */
  const onEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    }
  };

  const edit =
    (set: (v: string) => void, field: string) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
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
      title="Add user"
      description="An Eatinsta account for a store owner, with its activation key. Share the key as a QR code or a WhatsApp message."
      footer={
        <>
          <Button
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={busy}
            disabled={!ready}
            onClick={submit}
          >
            Add user
          </Button>
        </>
      }
    >
      <FormSection title="Basics">
        <Field
          label="Name"
          htmlFor="user-add-name"
          required
          error={fields.name}
          hint="The owner's name. It names their account and its key."
        >
          <Input
            id="user-add-name"
            autoFocus
            value={name}
            maxLength={80}
            placeholder="Asha Rao"
            aria-invalid={Boolean(fields.name)}
            onChange={edit(setName, "name")}
            onKeyDown={onEnter}
          />
        </Field>

        <Field
          label="Google email"
          htmlFor="user-add-email"
          required
          error={fields.email}
          hint="The Google account they will verify with. Only this account can connect their store online."
        >
          <Input
            id="user-add-email"
            type="email"
            inputMode="email"
            value={email}
            maxLength={200}
            placeholder="owner@gmail.com"
            aria-invalid={Boolean(fields.email)}
            onChange={edit(setEmail, "email")}
            onKeyDown={onEnter}
          />
        </Field>

        <Field
          label="Owner's phone"
          htmlFor="user-add-phone"
          error={fields.phone}
          hint="Optional. An Indian mobile; it fills in the WhatsApp link."
        >
          <Input
            id="user-add-phone"
            type="tel"
            inputMode="tel"
            value={phone}
            maxLength={24}
            placeholder="98765 43210"
            aria-invalid={Boolean(fields.phone)}
            onChange={edit(setPhone, "phone")}
            onKeyDown={onEnter}
          />
        </Field>

        <Field
          label="Note"
          htmlFor="user-add-note"
          error={fields.note}
          hint="Optional. For us only."
        >
          <Textarea
            id="user-add-note"
            value={note}
            maxLength={500}
            aria-invalid={Boolean(fields.note)}
            onChange={edit(setNote, "note")}
          />
        </Field>
      </FormSection>
    </Drawer>
  );
}
