"use client";

// Plans (EATINSTA_O3 §6.4, §6.6), in the Business Types frame. A plan is archived, never deleted:
// payments keep its name. PAUSED since 2026-12-22 (pos-backend D77): the app sells only the one-time
// payment, set in Admin Settings → One-time payment with the New store payment switch, App purchase
// and the locked pages. This page is out of the menu and kept for when subscriptions come back;
// restoring a plan here puts it on sale again.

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
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { Toggle } from "@/components/ui/toggle";
import { rupees } from "@/lib/analytics/format";
import type { Plan, PlanInput } from "@/lib/api/types";
import { formErrors } from "@/lib/describe-error";
import { displayText } from "@/lib/format";
import { usePlanArchive, usePlans, useSavePlan } from "@/lib/hooks/subscriptions";

const price = (minor: number | null) => (minor === null ? "—" : rupees(minor));

export default function PlansPage() {
  const [status, setStatus] = React.useState<"active" | "archived">("active");
  const query = usePlans(status === "archived");
  const archive = usePlanArchive();
  const [editing, setEditing] = React.useState<Plan | "new" | null>(null);
  // The one-time payment is a plan row too, edited only in Settings.
  const rows = (query.data ?? []).filter(
    (p) => p.kind !== "ONE_TIME" && (status === "archived" ? p.archivedAt !== null : p.archivedAt === null),
  );

  return (
    <>
      <ListPage
        title="Plans"
        subtitle="Paused: the app sells only the one-time payment (Admin Settings → One-time payment). A restored plan goes on sale again."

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
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Plus /> Add plan
          </Button>
        }
        query={query}
        isEmpty={rows.length === 0}
        empty={
          status === "archived"
            ? { title: "No archived plans" }
            : {
                title: "No plans on sale",
                description: "Plans are paused; the app sells the one-time payment.",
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
              <TH align="right">Lifetime</TH>
              <TH className="hidden xl:table-cell">Store products</TH>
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
                <TD align="right" className="tabular">
                  {price(p.lifetimePriceMinor)}
                  {p.mrpMinor ? (
                    <span className="block text-[12px] text-fg-muted line-through">
                      {rupees(p.mrpMinor)}
                    </span>
                  ) : null}
                </TD>
                <TD className="hidden max-w-56 text-[12px] text-fg-muted xl:table-cell">
                  <span className="block truncate">
                    iOS: {p.appleProductId ?? "—"}
                  </span>
                  <span className="block truncate">
                    Play: {p.googleProductId ?? "—"}
                  </span>
                </TD>
                <TD className="hidden max-w-72 truncate text-[12px] text-fg-muted lg:table-cell">
                  {p.features.join(" · ") || "—"}
                  <span className="block truncate">
                    AI: {aiLimitText(p.aiDailyQuestions, "day")} ·{" "}
                    {aiLimitText(p.aiMonthlyQuestions, "month")}
                  </span>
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
/** A whole count, blank as null (the AI settings' default), anything else NaN. */
function toCount(text: string): number | null {
  const t = text.replace(/[,\s]/g, "");
  if (t === "") return null;
  return /^\d{1,7}$/.test(t) ? Number(t) : Number.NaN;
}
const aiLimitText = (n: number | null | undefined, per: "day" | "month") =>
  n == null ? `default/${per}` : `${n.toLocaleString("en-IN")}/${per}`;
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
  const [lifetime, setLifetime] = React.useState(
    fromPaise(plan?.lifetimePriceMinor ?? null),
  );
  const [mrp, setMrp] = React.useState(fromPaise(plan?.mrpMinor ?? null));
  const [appleProductId, setAppleProductId] = React.useState(
    plan?.appleProductId ?? "",
  );
  const [googleProductId, setGoogleProductId] = React.useState(
    plan?.googleProductId ?? "",
  );
  const [features, setFeatures] = React.useState(
    (plan?.features ?? []).join("\n"),
  );
  const [popular, setPopular] = React.useState(plan?.popular ?? false);
  const [aiDaily, setAiDaily] = React.useState(
    plan?.aiDailyQuestions == null ? "" : String(plan.aiDailyQuestions),
  );
  const [aiMonthly, setAiMonthly] = React.useState(
    plan?.aiMonthlyQuestions == null ? "" : String(plan.aiMonthlyQuestions),
  );
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const m = toPaise(monthly);
  const y = toPaise(yearly);
  const l = toPaise(lifetime);
  const r = toPaise(mrp);
  const pricesOk =
    !Number.isNaN(m) &&
    !Number.isNaN(y) &&
    !Number.isNaN(l) &&
    !Number.isNaN(r) &&
    (m ?? 0) + (y ?? 0) + (l ?? 0) > 0;
  const productsNeedLifetime =
    (appleProductId.trim() !== "" || googleProductId.trim() !== "") &&
    l === null;
  const aiD = toCount(aiDaily);
  const aiM = toCount(aiMonthly);
  const aiOk = !Number.isNaN(aiD) && !Number.isNaN(aiM);
  const ready =
    name.trim() !== "" && pricesOk && !productsNeedLifetime && aiOk;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || save.isPending) return;
    const body: PlanInput = {
      name: name.trim(),
      tagline: tagline.trim() || null,
      monthlyPriceMinor: m,
      yearlyPriceMinor: y,
      lifetimePriceMinor: l,
      mrpMinor: r,
      appleProductId: appleProductId.trim() || null,
      googleProductId: googleProductId.trim() || null,
      features: features
        .split("\n")
        .map((f) => f.trim())
        .filter(Boolean),
      popular,
      aiDailyQuestions: aiD,
      aiMonthlyQuestions: aiM,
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
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Lifetime price (₹)"
              htmlFor="plan-lifetime"
              error={fields.lifetimePriceMinor}
              hint="One-time, GST included. What Razorpay charges."
            >
              <Input
                id="plan-lifetime"
                inputMode="decimal"
                value={lifetime}
                placeholder="5898"
                onChange={(e) => setLifetime(e.target.value)}
              />
            </Field>
            <Field
              label="MRP (₹)"
              htmlFor="plan-mrp"
              error={fields.mrpMinor}
              hint="Struck out beside the price. Never charged."
            >
              <Input
                id="plan-mrp"
                inputMode="decimal"
                value={mrp}
                placeholder="10999"
                onChange={(e) => setMrp(e.target.value)}
              />
            </Field>
          </div>
          {!pricesOk && (monthly || yearly || lifetime || mrp) ? (
            <p className="text-[12px] text-danger">
              Set a lifetime, monthly or yearly price above zero.
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="App Store product id"
              htmlFor="plan-apple-product"
              error={fields.appleProductId}
              hint="Non-consumable, from App Store Connect."
            >
              <Input
                id="plan-apple-product"
                value={appleProductId}
                maxLength={100}
                placeholder="com.eatinsta.posiq.lifetime"
                onChange={(e) => setAppleProductId(e.target.value)}
              />
            </Field>
            <Field
              label="Google Play product id"
              htmlFor="plan-google-product"
              error={fields.googleProductId}
              hint="One-time product, from Play Console."
            >
              <Input
                id="plan-google-product"
                value={googleProductId}
                maxLength={100}
                placeholder="posiq_lifetime"
                onChange={(e) => setGoogleProductId(e.target.value)}
              />
            </Field>
          </div>
          {productsNeedLifetime ? (
            <p className="text-[12px] text-danger">
              A plan sold in the App Store or Google Play needs a lifetime
              price.
            </p>
          ) : (
            <p className="text-[12px] text-fg-muted">
              Store prices are set in App Store Connect and Play Console; the
              app shows the store&apos;s own price there. Coupons apply to
              Razorpay only.
            </p>
          )}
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
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="AI questions per day"
              htmlFor="plan-ai-daily"
              error={fields.aiDailyQuestions}
              hint="Blank uses the AI settings' default. 0 means none."
            >
              <Input
                id="plan-ai-daily"
                inputMode="numeric"
                value={aiDaily}
                placeholder="Default"
                onChange={(e) => setAiDaily(e.target.value)}
              />
            </Field>
            <Field
              label="AI questions per month"
              htmlFor="plan-ai-monthly"
              error={fields.aiMonthlyQuestions}
              hint="Counted by India calendar month."
            >
              <Input
                id="plan-ai-monthly"
                inputMode="numeric"
                value={aiMonthly}
                placeholder="Default"
                onChange={(e) => setAiMonthly(e.target.value)}
              />
            </Field>
          </div>
          {!aiOk ? (
            <p className="text-[12px] text-danger">
              AI questions are whole numbers, 0 or more.
            </p>
          ) : null}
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
