"use client";

// Plans (EATINSTA_O3 §6.4, §6.6): what the app offers a store owner to pay for, in the Business
// Types frame. A plan is archived, never deleted: payments keep its name. The New store payment
// switch sits with them, because Optional or Required needs at least one active plan.

import * as React from "react";
import { toast } from "sonner";
import { Archive, Pencil, Plus, RotateCcw } from "lucide-react";
import { ListPage } from "@/components/frame/list-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { RowMenu, RowMenuItem } from "@/components/ui/menu";
import { Select } from "@/components/ui/select";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { Toggle } from "@/components/ui/toggle";
import { rupees } from "@/lib/analytics/format";
import type { Plan, PlanInput, StorePaymentMode } from "@/lib/api/types";
import { formErrors } from "@/lib/describe-error";
import { displayText } from "@/lib/format";
import {
  usePaymentMode,
  usePlanArchive,
  usePlans,
  useSavePlan,
  useSetPaymentMode,
} from "@/lib/hooks/subscriptions";

const MODES: ReadonlyArray<{ value: StorePaymentMode; label: string }> = [
  { value: "OFF", label: "New store payment: Off" },
  { value: "OPTIONAL", label: "New store payment: Optional" },
  { value: "REQUIRED", label: "New store payment: Required" },
];

const price = (minor: number | null) => (minor === null ? "—" : rupees(minor));

export default function PlansPage() {
  const [status, setStatus] = React.useState<"active" | "archived">("active");
  const query = usePlans(status === "archived");
  const mode = usePaymentMode();
  const setMode = useSetPaymentMode();
  const archive = usePlanArchive();
  const [editing, setEditing] = React.useState<Plan | "new" | null>(null);
  const rows = (query.data ?? []).filter((p) =>
    status === "archived" ? p.archivedAt !== null : p.archivedAt === null,
  );

  return (
    <>
      <ListPage
        title="Plans"
        subtitle={
          mode.data && !mode.data.paymentsAvailable
            ? "What store owners can pay for in the app. Payments are not set up on this server yet, so New store payment stays Off."
            : "What store owners can pay for in the app"
        }
        filters={[
          {
            label: "Status",
            value: status,
            none: "active",
            onChange: (v) => setStatus(v as "active" | "archived"),
            options: [
              { value: "active", label: "Active" },
              { value: "archived", label: "Archived" },
            ],
          },
        ]}
        actions={
          <>
            <Select
              id="store-payment-mode"
              className="w-60"
              value={mode.data?.storePaymentMode ?? "OFF"}
              disabled={!mode.data || setMode.isPending}
              onValueChange={(v) => setMode.mutate(v as StorePaymentMode)}
              options={MODES}
            />
            <Button variant="primary" onClick={() => setEditing("new")}>
              <Plus /> Add plan
            </Button>
          </>
        }
        query={query}
        isEmpty={rows.length === 0}
        empty={
          status === "archived"
            ? { title: "No archived plans" }
            : {
                title: "No plans yet",
                description: "Add a plan before asking stores to pay.",
                action: (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setEditing("new")}
                  >
                    <Plus /> Add plan
                  </Button>
                ),
              }
        }
      >
        <Table>
          <THead>
            <tr>
              <TH>Plan</TH>
              <TH align="right">Monthly</TH>
              <TH align="right">Yearly</TH>
              <TH className="hidden lg:table-cell">Features</TH>
              <TH>Status</TH>
              <TH className="w-12" align="right">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <tbody>
            {rows.map((p) => (
              <TR key={p.id}>
                <TD className="max-w-64">
                  <span className="block truncate font-semibold">
                    {displayText(p.name)}
                  </span>
                  {p.tagline ? (
                    <span className="block truncate text-[12px] text-fg-muted">
                      {displayText(p.tagline)}
                    </span>
                  ) : null}
                </TD>
                <TD align="right" className="tabular">
                  {price(p.monthlyPriceMinor)}
                </TD>
                <TD align="right" className="tabular">
                  {price(p.yearlyPriceMinor)}
                </TD>
                <TD className="hidden max-w-72 truncate text-[12px] text-fg-muted lg:table-cell">
                  {p.features.join(" · ") || "—"}
                </TD>
                <TD>
                  <span className="inline-flex gap-1.5">
                    <Badge tone={p.archivedAt ? "neutral" : "success"}>
                      {p.archivedAt ? "Archived" : "Active"}
                    </Badge>
                    {p.popular ? <Badge tone="info">Most popular</Badge> : null}
                  </span>
                </TD>
                <TD align="right">
                  <RowMenu label={`Actions for ${displayText(p.name)}`}>
                    <RowMenuItem onSelect={() => setEditing(p)}>
                      <Pencil /> Edit plan
                    </RowMenuItem>
                    {p.archivedAt ? (
                      <RowMenuItem
                        onSelect={() =>
                          archive.mutate({ id: p.id, archive: false })
                        }
                      >
                        <RotateCcw /> Restore
                      </RowMenuItem>
                    ) : (
                      <RowMenuItem
                        danger
                        onSelect={() =>
                          archive.mutate({ id: p.id, archive: true })
                        }
                      >
                        <Archive /> Archive
                      </RowMenuItem>
                    )}
                  </RowMenu>
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      </ListPage>
      {editing ? (
        <PlanDialog
          plan={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}

/** Rupees as typed ("499", "4,788.50") to paise; null when blank, NaN when not a price. */
function toPaise(text: string): number | null {
  const t = text.replace(/[,\s₹]/g, "");
  if (t === "") return null;
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : Number.NaN;
}
const fromPaise = (minor: number | null) =>
  minor === null ? "" : String(minor / 100);

function PlanDialog({
  plan,
  onClose,
}: {
  plan: Plan | null;
  onClose: () => void;
}) {
  const save = useSavePlan();
  const [name, setName] = React.useState(plan?.name ?? "");
  const [tagline, setTagline] = React.useState(plan?.tagline ?? "");
  const [monthly, setMonthly] = React.useState(
    fromPaise(plan?.monthlyPriceMinor ?? null),
  );
  const [yearly, setYearly] = React.useState(
    fromPaise(plan?.yearlyPriceMinor ?? null),
  );
  const [features, setFeatures] = React.useState(
    (plan?.features ?? []).join("\n"),
  );
  const [popular, setPopular] = React.useState(plan?.popular ?? false);
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const m = toPaise(monthly);
  const y = toPaise(yearly);
  const pricesOk =
    !Number.isNaN(m) && !Number.isNaN(y) && (m ?? 0) + (y ?? 0) > 0;
  const ready = name.trim() !== "" && pricesOk;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || save.isPending) return;
    const body: PlanInput = {
      name: name.trim(),
      tagline: tagline.trim() || null,
      monthlyPriceMinor: m,
      yearlyPriceMinor: y,
      features: features
        .split("\n")
        .map((f) => f.trim())
        .filter(Boolean),
      popular,
    };
    setFields({});
    save.mutate(
      { id: plan?.id, body },
      {
        onSuccess: onClose,
        onError: (err) => {
          const parts = formErrors(
            err,
            "Could not save the plan. Please try again.",
          );
          setFields(parts.fields);
          if (parts.message) toast.error(parts.message);
        },
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        eyebrow="Plans"
        title={plan ? "Edit plan" : "Add plan"}
      >
        <form onSubmit={submit} className="space-y-3">
          <Field label="Name" htmlFor="plan-name" required error={fields.name}>
            <Input
              id="plan-name"
              autoFocus
              value={name}
              maxLength={80}
              placeholder="Pro"
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field
            label="Tagline"
            htmlFor="plan-tagline"
            error={fields.tagline}
            hint="Optional. One line under the name."
          >
            <Input
              id="plan-tagline"
              value={tagline}
              maxLength={160}
              placeholder="For busy stores"
              onChange={(e) => setTagline(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Monthly price (₹)"
              htmlFor="plan-monthly"
              error={fields.monthlyPriceMinor}
              hint="GST included."
            >
              <Input
                id="plan-monthly"
                inputMode="decimal"
                value={monthly}
                placeholder="499"
                onChange={(e) => setMonthly(e.target.value)}
              />
            </Field>
            <Field
              label="Yearly price (₹)"
              htmlFor="plan-yearly"
              error={fields.yearlyPriceMinor}
              hint="Blank: not offered."
            >
              <Input
                id="plan-yearly"
                inputMode="decimal"
                value={yearly}
                placeholder="4788"
                onChange={(e) => setYearly(e.target.value)}
              />
            </Field>
          </div>
          {!pricesOk && (monthly || yearly) ? (
            <p className="text-[12px] text-danger">
              Set a monthly or a yearly price above zero.
            </p>
          ) : null}
          <Field
            label="Features"
            htmlFor="plan-features"
            error={fields.features}
            hint="One per line. Shown on the plan's card in the app."
          >
            <Textarea
              id="plan-features"
              value={features}
              rows={4}
              onChange={(e) => setFeatures(e.target.value)}
            />
          </Field>
          <Toggle
            checked={popular}
            onChange={setPopular}
            label="Mark as most popular"
          />
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" onClick={onClose} disabled={save.isPending}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={!ready}
              loading={save.isPending}
            >
              {plan ? "Save" : "Add plan"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
