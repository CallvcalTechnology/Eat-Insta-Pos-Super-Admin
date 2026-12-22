"use client";

// Settings → One-time payment, below the payment itself (pos-backend D77): whether the app asks new
// stores to pay, what the app shows around buying, and which pages stay locked until the owner pays.
// They lived on the Plans page until plans were paused; the server's rules are unchanged.

import * as React from "react";
import { toast } from "sonner";
import { Clapperboard, CreditCard, LockKeyhole, Save } from "lucide-react";
import { Panel } from "@/components/admin/panel";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import type { AndroidIndiaBilling, AppPurchaseSettings, LockablePage, PageLocksView, StorePaymentMode } from "@/lib/api/types";
import { describeError, formErrors } from "@/lib/describe-error";
import { useAppPurchase, usePageLocks, usePaymentMode, useSaveAppPurchase, useSavePageLocks, useSetPaymentMode } from "@/lib/hooks/subscriptions";

const MODES: ReadonlyArray<{ value: StorePaymentMode; label: string }> = [
  { value: "OFF", label: "Off: the app asks for nothing" },
  { value: "OPTIONAL", label: "Optional: owners may skip it" },
  { value: "REQUIRED", label: "Required: owners pay before their key" },
];

/** Off / Optional / Required, saved as soon as it is picked. */
export function StorePaymentPanel() {
  const mode = usePaymentMode();
  const setMode = useSetPaymentMode();
  const panel = (body: React.ReactNode) => (
    <Panel icon={CreditCard} title="New store payment" subtitle="Whether the app asks a new store owner for the one-time payment.">
      {body}
    </Panel>
  );
  if (mode.isError) return panel(<ErrorState description={describeError(mode.error)} onRetry={() => void mode.refetch()} />);
  const view = mode.data;
  const notes = !view
    ? null
    : !view.paymentsAvailable
      ? "Payments are not set up on this server (Razorpay, App Store or Google Play in Server Settings), so this acts as Off."
      : view.oneTimePayment === false
        ? "Create the one-time payment above first: until then this acts as Off."
        : null;
  return panel(
    <Field
      label="Ask new stores to pay"
      htmlFor="store-payment-mode"
      hint={notes ?? "Accounts on manual billing never see it. A change reaches phones at their next check-in."}
    >
      {view ? (
        <Select
          id="store-payment-mode"
          className="sm:max-w-sm"
          value={view.storePaymentMode}
          disabled={setMode.isPending}
          onValueChange={(v) => setMode.mutate(v as StorePaymentMode)}
          options={MODES}
        />
      ) : (
        <Skeleton className="h-9 w-full sm:max-w-sm" />
      )}
    </Field>,
  );
}

const ANDROID_INDIA: ReadonlyArray<{ value: AndroidIndiaBilling; label: string }> = [
  { value: "PLAY_AND_RAZORPAY", label: "Google Play and Razorpay (Play user choice billing)" },
  { value: "RAZORPAY_ONLY", label: "Razorpay only (builds outside Play)" },
  { value: "PLAY_ONLY", label: "Google Play only" },
];

/** The video before the payment page, and how Android phones in India pay. */
export function AppPurchasePanel() {
  const current = useAppPurchase();
  const panel = (body: React.ReactNode) => (
    <Panel icon={Clapperboard} title="App purchase" subtitle="What the app shows around paying, and how Android phones in India pay.">
      {body}
    </Panel>
  );
  if (current.isError) return panel(<ErrorState description={describeError(current.error)} onRetry={() => void current.refetch()} />);
  // A save remounts the form with what the server now holds.
  return panel(<AppPurchaseForm key={current.data ? JSON.stringify(current.data) : "loading"} saved={current.data ?? null} />);
}

function AppPurchaseForm({ saved }: { saved: AppPurchaseSettings | null }) {
  const save = useSaveAppPurchase();
  const [video, setVideo] = React.useState(saved?.introVideoUrl ?? "");
  const [android, setAndroid] = React.useState<AndroidIndiaBilling>(saved?.androidIndiaBilling ?? "PLAY_AND_RAZORPAY");
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const videoOk = video.trim() === "" || /^https:\/\/\S+$/i.test(video.trim());
  const dirty = saved !== null && (video.trim() !== (saved.introVideoUrl ?? "") || android !== saved.androidIndiaBilling);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!saved || !dirty || !videoOk || save.isPending) return;
    setFields({});
    save.mutate(
      { introVideoUrl: video.trim() || null, androidIndiaBilling: android },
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
    <form onSubmit={submit} className="space-y-4">
      <Field
        label="Video before the payment page"
        htmlFor="intro-video"
        error={fields.introVideoUrl ?? (videoOk ? undefined : "An https link")}
        hint="A YouTube link, or a public https MP4 (e.g. on S3). Blank: no video page."
      >
        {saved ? (
          <Input id="intro-video" value={video} maxLength={500} placeholder="https://youtu.be/…" onChange={(e) => setVideo(e.target.value)} />
        ) : (
          <Skeleton className="h-9 w-full" />
        )}
      </Field>
      <Field
        label="Android phones in India pay with"
        htmlFor="android-india"
        error={fields.androidIndiaBilling}
        hint="Apps on Google Play must offer Play billing beside Razorpay, and enrol in user choice billing in Play Console. iPhones and iPads always use the App Store; Android outside India always uses Google Play."
      >
        {saved ? (
          <Select id="android-india" value={android} onValueChange={(v) => setAndroid(v as AndroidIndiaBilling)} options={ANDROID_INDIA} />
        ) : (
          <Skeleton className="h-9 w-full" />
        )}
      </Field>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={!dirty || !videoOk} loading={save.isPending}>
          <Save /> Save changes
        </Button>
      </div>
    </form>
  );
}

const LOCK_CHOICES: ReadonlyArray<{ value: "locked" | "open"; label: string }> = [
  { value: "locked", label: "Locked until paid" },
  { value: "open", label: "Open to everyone" },
];

/** How many pages the server can lock (pos-backend LOCKABLE_PAGES), for the skeleton's rows. */
const LOCKABLE_COUNT = 10;

/**
 * The app's pages locked for an owner who has not paid (pos-backend D75). The server decides who
 * has paid: the one-time payment, a plan given by hand, Manual billing, or New store payment Off
 * opens every page. Phones hear a change at their next check-in.
 */
export function PageLocksPanel() {
  const current = usePageLocks();
  const panel = (body: React.ReactNode) => (
    <Panel icon={LockKeyhole} title="Locked until paid" subtitle="App pages a store owner cannot open until they pay. Staff phones follow their owner.">
      {body}
    </Panel>
  );
  if (current.isError) return panel(<ErrorState description={describeError(current.error)} onRetry={() => void current.refetch()} />);
  return panel(<PageLocksForm key={current.data ? current.data.pages.map((p) => `${p.key}:${p.locked}`).join() : "loading"} saved={current.data ?? null} />);
}

function PageLocksForm({ saved }: { saved: PageLocksView | null }) {
  const save = useSavePageLocks();
  const [chosen, setChosen] = React.useState<Partial<Record<LockablePage, boolean>>>({});
  const pages = saved?.pages ?? [];
  const isLocked = (key: LockablePage, server: boolean) => chosen[key] ?? server;
  const dirty = pages.some((p) => isLocked(p.key, p.locked) !== p.locked);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!saved || !dirty || save.isPending) return;
    save.mutate(pages.filter((p) => isLocked(p.key, p.locked)).map((p) => p.key));
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="divide-y divide-border rounded-md border border-border">
        {saved
          ? pages.map((p) => (
              <div key={p.key} className="flex items-center justify-between gap-3 px-3 py-2">
                <label htmlFor={`lock-${p.key}`} className="text-[13px] font-medium">
                  {p.label}
                </label>
                <Select
                  id={`lock-${p.key}`}
                  className="w-48"
                  value={isLocked(p.key, p.locked) ? "locked" : "open"}
                  disabled={save.isPending}
                  onValueChange={(v) => setChosen((c) => ({ ...c, [p.key]: v === "locked" }))}
                  options={LOCK_CHOICES}
                />
              </div>
            ))
          : Array.from({ length: LOCKABLE_COUNT }, (_, i) => (
              <div key={i} role={i === 0 ? "status" : undefined} aria-label={i === 0 ? "Loading pages" : undefined} className="flex items-center justify-between gap-3 px-3 py-2">
                <Skeleton className="h-3.5" style={{ width: `${28 + ((i * 7) % 18)}%` }} />
                <Skeleton className="h-9 w-48" />
              </div>
            ))}
      </div>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={!dirty} loading={save.isPending}>
          <Save /> Save changes
        </Button>
      </div>
    </form>
  );
}
