"use client";

// "Give a plan": one paid outside the app, or free, for one of the account's businesses or for the one
// they set up next (pos-backend D62, D81). Every business pays for itself, so it always says which.

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { AccountSubscription, PlanPeriod } from "@/lib/api/types";
import { businessName } from "@/lib/business";
import { formErrors } from "@/lib/describe-error";
import { displayText } from "@/lib/format";
import { useGivePlan, usePlans } from "@/lib/hooks/subscriptions";

const PERIODS: { value: PlanPeriod; label: string }[] = [
  { value: "MONTH", label: "One month" },
  { value: "YEAR", label: "One year" },
  { value: "LIFETIME", label: "One-time (for life)" },
];

/** The choice for a plan that waits for the business they set up next. */
const NEXT = "next";

function rupeesToPaise(text: string): number | null {
  const t = text.trim();
  if (t === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}

export function GivePlanDialog({
  account,
  businessId,
  onClose,
}: {
  account: AccountSubscription;
  /** On a business's own page: for that one, without asking. */
  businessId?: string;
  onClose: () => void;
}) {
  const plans = usePlans(false);
  const give = useGivePlan();
  const [picked, setPicked] = React.useState("");
  // While plans are paused (pos-backend D77) the one-time payment is usually all there is: picked for you.
  const only = plans.data?.length === 1 ? plans.data[0] : undefined;
  const planId = picked || only?.id || "";
  const plan = plans.data?.find((p) => p.id === planId);
  // The one-time payment is given for life only.
  const periods = plan?.kind === "ONE_TIME" ? PERIODS.filter((p) => p.value === "LIFETIME") : PERIODS;
  const [chosenPeriod, setPeriod] = React.useState<PlanPeriod>("MONTH");
  const period = periods.some((p) => p.value === chosenPeriod) ? chosenPeriod : periods[0].value;
  const [amount, setAmount] = React.useState("");
  const [note, setNote] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string | undefined>>({});
  const paise = rupeesToPaise(amount);

  const open = account.businesses.filter((b) => b.status !== "CLOSED");
  // With one business it can only be that one, with none only their next; with several, never guessed.
  const [chosen, setChosen] = React.useState(open.length === 0 ? NEXT : open.length === 1 ? open[0].id : "");
  const target = businessId ?? chosen;
  const business = account.businesses.find((b) => b.id === target);
  // The one-time (for life) period is bought once for each business.
  const heldForLife =
    target === NEXT
      ? account.periods.some((p) => p.business === null && p.lifetime && p.state !== "REVOKED")
      : (business?.access.offlineForLife ?? false);
  const periodBlocked = period === "LIFETIME" && heldForLife;
  const ready = target !== "" && planId !== "" && paise !== null && note.trim().length >= 3 && !periodBlocked;
  const name = displayText(account.user.name);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow={businessId && business ? `${name} · ${businessName(business)}` : name} title="Give a plan">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready) return;
            give.mutate(
              { userId: account.user.id, body: { businessId: target === NEXT ? null : target, planId, period, amountMinor: paise!, note: note.trim() } },
              {
                onSuccess: onClose,
                onError: (err) => {
                  const f = formErrors(err, "Could not give the plan.");
                  setErrors({ ...f.fields, form: f.message ?? undefined });
                },
              },
            );
          }}
        >
          <p className="mb-4 text-sm text-fg-muted">
            For a plan paid outside the app (cash, bank transfer) or given free. A monthly or yearly period starts when the one running now ends.
            {open.length === 0 && !businessId ? " They have no business yet: it waits for the one they set up next." : null}
          </p>
          <div className="grid gap-4">
            {businessId || open.length === 0 ? null : (
              <Field
                label="Business"
                htmlFor="give-business"
                required
                error={errors.businessId}
                hint={target === NEXT ? "It waits for the one they set up next." : "Each business has a plan of its own."}
              >
                <Select
                  id="give-business"
                  value={chosen}
                  onValueChange={setChosen}
                  placeholder="Pick a business"
                  options={[
                    ...open.map((b) => ({ value: b.id, label: businessName(b), hint: b.businessKey })),
                    { value: NEXT, label: "Their next business" },
                  ]}
                />
              </Field>
            )}
            <Field label="Plan" htmlFor="give-plan" required error={errors.planId}>
              <Select
                id="give-plan"
                value={planId}
                onValueChange={setPicked}
                placeholder={plans.isLoading ? "Loading…" : plans.data?.length === 0 ? "Create the one-time payment in Settings first" : "Pick a plan"}
                options={(plans.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
              />
            </Field>
            <Field
              label="Length"
              htmlFor="give-period"
              required
              error={errors.period ?? (periodBlocked ? "This business already has it for life" : undefined)}
            >
              <Select
                id="give-period"
                value={period}
                onValueChange={(v) => setPeriod(v as PlanPeriod)}
                options={periods.map((p) => ({ ...p, disabled: p.value === "LIFETIME" && heldForLife }))}
              />
            </Field>
            <Field
              label="Amount collected (₹, GST included)"
              htmlFor="give-amount"
              error={errors.amountMinor ?? (paise === null ? "Rupees, like 499 or 499.50" : undefined)}
              hint="Leave empty or 0 for a free plan."
            >
              <Input id="give-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Note" htmlFor="give-note" required error={errors.note} hint="How it was paid, or why it is free. Kept with the payment.">
              <Textarea id="give-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </div>
          {errors.form ? <p className="mt-3 text-sm text-danger">{errors.form}</p> : null}
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" onClick={onClose} disabled={give.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!ready} loading={give.isPending}>
              Give plan
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
