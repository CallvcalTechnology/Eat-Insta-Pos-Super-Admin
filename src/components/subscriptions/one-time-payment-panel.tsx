"use client";

// The one-time payment (pos-backend D77): what a new store owner pays once, after signing in with
// Google. Our admin sets the MRP and the selling price here. It is created once; after that the same
// form only edits it. The app's page shows the MRP struck out, the selling price, and what is left to
// pay after a coupon; the server prices every order itself.

import * as React from "react";
import { toast } from "sonner";
import { IndianRupee, Save } from "lucide-react";
import { Panel } from "@/components/admin/panel";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { rupees } from "@/lib/analytics/format";
import type { OneTimePayment } from "@/lib/api/types";
import { describeError, formErrors } from "@/lib/describe-error";
import { useOneTimePayment, usePaymentMode, useSaveOneTimePayment } from "@/lib/hooks/subscriptions";
import { fromPaise, toNumber, toPaise } from "@/lib/marketing";

/** Razorpay's smallest order, ₹1, and the server's ceiling, ₹10,00,000. */
const MIN_MINOR = 100;
const MAX_MINOR = 100_000_000;

const TITLE = "One-time payment";
const SUBTITLE = "What a new store owner pays once, after signing in with Google. GST included.";

export function OneTimePaymentPanel() {
  const query = useOneTimePayment();
  if (query.isLoading) return <OneTimePaymentSkeleton />;
  if (query.isError) {
    return (
      <Panel icon={IndianRupee} title={TITLE} subtitle={SUBTITLE}>
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      </Panel>
    );
  }
  // A save remounts the form with what the server now holds.
  const current = query.data ?? null;
  return <OneTimePaymentForm key={current?.updatedAt ?? "new"} current={current} />;
}

/** An AI question limit as typed: null when blank (the AI settings' defaults), NaN when not a count. */
function countOf(text: string, max: number): number | null {
  const n = toNumber(text);
  return n === null || (Number.isInteger(n) && n <= max) ? n : Number.NaN;
}

/** The store-products line: which stores this server sells through that have no product ID yet. */
function missingStores(channels: { appStore: boolean; googlePlay: boolean } | undefined, apple: string, google: string): string[] {
  return [channels?.googlePlay && !google.trim() ? "Google Play" : null, channels?.appStore && !apple.trim() ? "the App Store" : null].filter(
    (s): s is string => s !== null,
  );
}

/** A price box's problem, or nothing; a blank box is only wrong once the form is sent. */
function priceProblem(minor: number | null): string | undefined {
  if (minor === null) return undefined;
  if (Number.isNaN(minor)) return "A price in rupees, like 4000 or 3999.50";
  if (minor < MIN_MINOR) return "At least ₹1";
  if (minor > MAX_MINOR) return "At most ₹10,00,000";
  return undefined;
}

function OneTimePaymentForm({ current }: { current: OneTimePayment | null }) {
  const save = useSaveOneTimePayment();
  const [mrp, setMrp] = React.useState(current ? fromPaise(current.mrpMinor) : "");
  const [price, setPrice] = React.useState(current ? fromPaise(current.priceMinor) : "");
  const [apple, setApple] = React.useState(current?.appleProductId ?? "");
  const [google, setGoogle] = React.useState(current?.googleProductId ?? "");
  const [appleStore, setAppleStore] = React.useState(current?.appleLifetimePriceMinor == null ? "" : fromPaise(current.appleLifetimePriceMinor));
  const [googleStore, setGoogleStore] = React.useState(current?.googleLifetimePriceMinor == null ? "" : fromPaise(current.googleLifetimePriceMinor));
  const [aiDaily, setAiDaily] = React.useState(current?.aiDailyQuestions == null ? "" : String(current.aiDailyQuestions));
  const [aiMonthly, setAiMonthly] = React.useState(current?.aiMonthlyQuestions == null ? "" : String(current.aiMonthlyQuestions));
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const [tried, setTried] = React.useState(false);
  const channels = usePaymentMode().data?.channels;
  const missing = missingStores(channels, apple, google);

  const m = toPaise(mrp);
  const p = toPaise(price);
  const mrpError = fields.mrpMinor ?? priceProblem(m) ?? (tried && m === null ? "Required" : undefined);
  const priceAbove = m !== null && p !== null && !Number.isNaN(m) && !Number.isNaN(p) && p > m;
  const priceError =
    fields.priceMinor ?? priceProblem(p) ?? (priceAbove ? "Must not be more than the MRP" : tried && p === null ? "Required" : undefined);
  // A store price is optional: blank shows the store's own price; otherwise it is checked like the others.
  const appleStorePaise = appleStore.trim() === "" ? null : toPaise(appleStore);
  const googleStorePaise = googleStore.trim() === "" ? null : toPaise(googleStore);
  const storePricesOk = [appleStorePaise, googleStorePaise].every((v) => v === null || (!Number.isNaN(v) && !priceProblem(v)));
  const daily = countOf(aiDaily, 100_000);
  const monthly = countOf(aiMonthly, 1_000_000);
  const aiOk = !Number.isNaN(daily) && !Number.isNaN(monthly);
  const valid = m !== null && p !== null && !priceProblem(m) && !priceProblem(p) && !priceAbove && aiOk && storePricesOk;
  const dirty =
    current === null ||
    m !== current.mrpMinor ||
    p !== current.priceMinor ||
    apple.trim() !== (current.appleProductId ?? "") ||
    google.trim() !== (current.googleProductId ?? "") ||
    appleStorePaise !== (current.appleLifetimePriceMinor ?? null) ||
    googleStorePaise !== (current.googleLifetimePriceMinor ?? null) ||
    daily !== current.aiDailyQuestions ||
    monthly !== current.aiMonthlyQuestions;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!valid || !dirty || save.isPending) return;
    setFields({});
    save.mutate(
      {
        exists: current !== null,
        body: {
          mrpMinor: m,
          priceMinor: p,
          appleProductId: apple.trim() || null,
          googleProductId: google.trim() || null,
          appleLifetimePriceMinor: appleStorePaise,
          googleLifetimePriceMinor: googleStorePaise,
          aiDailyQuestions: daily,
          aiMonthlyQuestions: monthly,
        },
      },
      {
        onError: (err) => {
          const parts = formErrors(err, "Could not save. Please try again.");
          setFields(parts.fields);
          if (parts.message) toast.error(parts.message);
        },
      },
    );
  }

  return (
    <Panel
      icon={IndianRupee}
      title={TITLE}
      subtitle={current ? SUBTITLE : "Not created yet. Set it once; after that you can only edit it."}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="MRP (₹)" htmlFor="one-time-mrp" required error={mrpError} hint="The struck-out price the app shows.">
            <Input
              id="one-time-mrp"
              inputMode="decimal"
              autoComplete="off"
              placeholder="10000"
              value={mrp}
              aria-invalid={mrpError ? true : undefined}
              onChange={(e) => setMrp(e.target.value)}
            />
          </Field>
          <Field label="Selling price (₹)" htmlFor="one-time-price" required error={priceError} hint="What the owner pays, before a coupon.">
            <Input
              id="one-time-price"
              inputMode="decimal"
              autoComplete="off"
              placeholder="4000"
              value={price}
              aria-invalid={priceError ? true : undefined}
              onChange={(e) => setPrice(e.target.value)}
            />
          </Field>
        </div>

        <PricePreview mrpMinor={valid ? m : null} priceMinor={valid ? p : null} />

        <div className="space-y-3 border-t border-border pt-4">
          {/* One line either way, so the warning moves nothing when it appears. */}
          {missing.length > 0 ? (
            <p className="text-[12px] text-warning" data-testid="one-time-store-warning">
              <span className="font-semibold">{missing.join(" and ")}</span> {missing.length > 1 ? "are" : "is"} set up on this server: without
              its product ID, phones that pay there cannot buy it.
            </p>
          ) : (
            <p className="text-[12px] text-fg-muted">
              <span className="font-semibold text-fg">Store products</span>: for phones that pay through the App Store or Google Play, which
              charge their own price.
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="App Store product ID" htmlFor="one-time-apple" error={fields.appleProductId}>
              <Input id="one-time-apple" autoComplete="off" maxLength={100} placeholder="com.eatinsta.onetime" value={apple} onChange={(e) => setApple(e.target.value)} />
            </Field>
            <Field label="Google Play product ID" htmlFor="one-time-google" error={fields.googleProductId}>
              <Input id="one-time-google" autoComplete="off" maxLength={100} placeholder="eatinsta_onetime" value={google} onChange={(e) => setGoogle(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="App Store price (GST included)"
              htmlFor="one-time-apple-price"
              error={fields.appleLifetimePriceMinor ?? (appleStorePaise !== null ? priceProblem(appleStorePaise) : undefined)}
              hint="Blank: the App Store's own price."
            >
              <Input id="one-time-apple-price" inputMode="decimal" autoComplete="off" placeholder="Store price" value={appleStore} onChange={(e) => setAppleStore(e.target.value)} />
            </Field>
            <Field
              label="Google Play price (GST included)"
              htmlFor="one-time-google-price"
              error={fields.googleLifetimePriceMinor ?? (googleStorePaise !== null ? priceProblem(googleStorePaise) : undefined)}
              hint="Blank: Google Play's own price."
            >
              <Input id="one-time-google-price" inputMode="decimal" autoComplete="off" placeholder="Store price" value={googleStore} onChange={(e) => setGoogleStore(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="AI questions a day"
              htmlFor="one-time-ai-daily"
              error={fields.aiDailyQuestions ?? (Number.isNaN(daily) ? "A whole number" : undefined)}
              hint="Blank: the AI settings' default."
            >
              <Input id="one-time-ai-daily" inputMode="numeric" autoComplete="off" placeholder="Default" value={aiDaily} onChange={(e) => setAiDaily(e.target.value)} />
            </Field>
            <Field
              label="AI questions a month"
              htmlFor="one-time-ai-monthly"
              error={fields.aiMonthlyQuestions ?? (Number.isNaN(monthly) ? "A whole number" : undefined)}
              hint="Blank: the AI settings' default."
            >
              <Input id="one-time-ai-monthly" inputMode="numeric" autoComplete="off" placeholder="Default" value={aiMonthly} onChange={(e) => setAiMonthly(e.target.value)} />
            </Field>
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" disabled={!dirty || (tried && !valid)} loading={save.isPending}>
            <Save /> {current ? "Save changes" : "Create one-time payment"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

/** The preview box is one fixed height in every state, and in the skeleton, so nothing moves. */
const PREVIEW_BOX = "flex h-[84px] flex-col justify-center gap-0.5 rounded-[10px] border border-border bg-surface-muted px-4";

/** What the app's page will show: the MRP struck out, the selling price, and the saving. */
function PricePreview({ mrpMinor, priceMinor }: { mrpMinor: number | null; priceMinor: number | null }) {
  const off = mrpMinor && priceMinor !== null && mrpMinor > priceMinor ? Math.floor(((mrpMinor - priceMinor) * 100) / mrpMinor) : 0;
  return (
    <div className={PREVIEW_BOX} aria-live="polite" data-testid="one-time-preview">
      <p className="text-[12px] leading-4 text-fg-muted">The owner sees</p>
      {mrpMinor !== null && priceMinor !== null ? (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2 text-[13px] leading-7">
            <span className="tabular text-[18px] font-extrabold text-fg">{rupees(priceMinor)}</span>
            {mrpMinor > priceMinor ? (
              <>
                <span className="tabular text-fg-muted line-through">{rupees(mrpMinor)}</span>
                <span className="font-semibold text-success">{off}% off</span>
              </>
            ) : null}
          </p>
          <p className="text-[12px] leading-4 text-fg-muted">A coupon comes off the selling price; the rest is what they pay.</p>
        </>
      ) : (
        <p className="text-[13px] leading-7 text-fg-subtle">Enter the MRP and the selling price.</p>
      )}
    </div>
  );
}

/**
 * The form's shape while it loads: the same labels and hints, grey blocks where the boxes and the
 * figures go, so nothing moves when it arrives.
 */
function OneTimePaymentSkeleton() {
  return (
    <Panel icon={IndianRupee} title={TITLE} subtitle={SUBTITLE}>
      <div role="status" aria-label="Loading the one-time payment" className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="MRP (₹)" required hint="The struck-out price the app shows.">
            <Skeleton className="h-9 w-full" />
          </Field>
          <Field label="Selling price (₹)" required hint="What the owner pays, before a coupon.">
            <Skeleton className="h-9 w-full" />
          </Field>
        </div>
        <div className={PREVIEW_BOX}>
          <p className="text-[12px] leading-4 text-fg-muted">The owner sees</p>
          <div className="flex h-7 items-center">
            <Skeleton className="h-5 w-44" />
          </div>
          <div className="flex h-4 items-center">
            <Skeleton className="h-3 w-72" />
          </div>
        </div>
        <div className="space-y-3 border-t border-border pt-4">
          <p className="text-[12px] text-fg-muted">
            <span className="font-semibold text-fg">Store products</span>: for phones that pay through the App Store or Google Play, which
            charge their own price.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="App Store product ID">
              <Skeleton className="h-9 w-full" />
            </Field>
            <Field label="Google Play product ID">
              <Skeleton className="h-9 w-full" />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="AI questions a day" hint="Blank: the AI settings' default.">
              <Skeleton className="h-9 w-full" />
            </Field>
            <Field label="AI questions a month" hint="Blank: the AI settings' default.">
              <Skeleton className="h-9 w-full" />
            </Field>
          </div>
        </div>
        <div className="flex justify-end">
          <Skeleton className="h-9 w-40" />
        </div>
      </div>
    </Panel>
  );
}
