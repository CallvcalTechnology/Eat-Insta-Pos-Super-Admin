"use client";

// Subscriptions (EATINSTA_O3 §6.6): plans, payments and the new-store payment mode; and our admin's
// control of payments and plans held (pos-backend D62): re-check, refund, give, revoke, move an end.

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { platformApi } from "@/lib/api/endpoints";
import type {
  AppPurchaseSettings,
  GivePlanInput,
  LockablePage,
  PaymentQuery,
  PlanInput,
  StorePaymentMode,
  SubscriptionStatusFilter,
} from "@/lib/api/types";
import { describeError } from "@/lib/describe-error";

function useRefresh() {
  const qc = useQueryClient();
  return () => {
    for (const key of ["plans", "payment-mode", "app-purchase", "page-locks", "account-subscription", "audit"])
      void qc.invalidateQueries({ queryKey: [key] });
  };
}

export const usePlans = (archived: boolean) =>
  useQuery({
    queryKey: ["plans", archived],
    queryFn: () => platformApi.plans.list(archived),
    placeholderData: keepPreviousData,
  });

/** Errors stay with the dialog's fields, so no toast here. */
export function useSavePlan() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: PlanInput }) =>
      id ? platformApi.plans.update(id, body) : platformApi.plans.create(body),
    onSuccess: (plan, { id }) => {
      refresh();
      toast.success(id ? `${plan.name} saved` : `${plan.name} added`);
    },
  });
}

export function usePlanArchive() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, archive }: { id: string; archive: boolean }) =>
      archive ? platformApi.plans.archive(id) : platformApi.plans.restore(id),
    onSuccess: (plan) => {
      refresh();
      toast.success(
        plan.archivedAt ? `${plan.name} archived` : `${plan.name} restored`,
      );
    },
    onError: (e) => toast.error(describeError(e)),
  });
}

export const usePayments = (q: PaymentQuery) =>
  useQuery({
    queryKey: ["payments", q],
    queryFn: ({ signal }) => platformApi.payments.list(q, signal),
    placeholderData: keepPreviousData,
  });

export const usePaymentMode = () =>
  useQuery({
    queryKey: ["payment-mode"],
    queryFn: () => platformApi.paymentMode.get(),
  });

export function useSetPaymentMode() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (mode: StorePaymentMode) => platformApi.paymentMode.set(mode),
    onSuccess: () => {
      refresh();
      toast.success("New store payment saved");
    },
    onError: (e) => toast.error(describeError(e)),
  });
}

export const useAppPurchase = () =>
  useQuery({
    queryKey: ["app-purchase"],
    queryFn: () => platformApi.appPurchase.get(),
  });

/** Errors stay with the form's fields, so no toast for them here. */
export function useSaveAppPurchase() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: Partial<AppPurchaseSettings>) =>
      platformApi.appPurchase.set(body),
    onSuccess: () => {
      refresh();
      toast.success("App purchase settings saved");
    },
  });
}

/** The app's pages locked until the owner pays (D74). */
export const usePageLocks = () =>
  useQuery({
    queryKey: ["page-locks"],
    queryFn: () => platformApi.pageLocks.get(),
  });

export function useSavePageLocks() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (locked: LockablePage[]) => platformApi.pageLocks.set(locked),
    onSuccess: () => {
      refresh();
      toast.success("Locked pages saved");
    },
    onError: (e) => toast.error(describeError(e)),
  });
}

// ── Admin control of payments and plans (D62) ──

/** After a money move: every view of payments, plans held, the user and the trail. */
function useRefreshMoney() {
  const qc = useQueryClient();
  return () => {
    for (const key of ["payments", "payment", "payment-totals", "subscriptions", "account-subscription", "user", "events", "audit"])
      void qc.invalidateQueries({ queryKey: [key] });
  };
}

export const usePaymentTotals = (q: { from?: string; to?: string } = {}) =>
  useQuery({
    queryKey: ["payment-totals", q],
    queryFn: () => platformApi.payments.totals(q),
  });

export const usePayment = (id: string) =>
  useQuery({
    queryKey: ["payment", id],
    queryFn: () => platformApi.payments.get(id),
  });

export function useRecheckPayment() {
  const refresh = useRefreshMoney();
  return useMutation({
    mutationFn: (id: string) => platformApi.payments.recheck(id),
    onSuccess: (r) => {
      refresh();
      const said = {
        CREDITED: "Razorpay says it was paid: the plan is credited",
        ALREADY: "This payment was already credited",
        NOT_PAID: "Razorpay has no completed payment for this order",
        MISMATCH: "Razorpay's amount does not match this order: nothing was credited",
      }[r.outcome];
      if (r.outcome === "CREDITED" || r.outcome === "ALREADY") toast.success(said);
      else toast.warning(said);
    },
    onError: (e) => toast.error(describeError(e)),
  });
}

/** Errors stay with the dialog's fields, so no toast here. */
export function useRefundPayment() {
  const refresh = useRefreshMoney();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; amountMinor?: number; reason: string }) =>
      platformApi.payments.refund(id, body),
    onSuccess: (r) => {
      refresh();
      toast.success(
        r.refundStatus === "processed"
          ? r.whole
            ? "Refunded in full: the plan is withdrawn"
            : "Part refunded"
          : "Refund sent to Razorpay: it shows here once Razorpay completes it",
      );
    },
  });
}

export const useSubscriptions = (q: {
  q?: string;
  status?: SubscriptionStatusFilter;
  page?: number;
  limit?: number;
}) =>
  useQuery({
    queryKey: ["subscriptions", q],
    queryFn: ({ signal }) => platformApi.subscriptions.list(q, signal),
    placeholderData: keepPreviousData,
  });

export const useAccountSubscription = (userId: string, enabled = true) =>
  useQuery({
    queryKey: ["account-subscription", userId],
    queryFn: () => platformApi.subscriptions.get(userId),
    enabled,
  });

/** Errors stay with the dialog's fields, so no toast here. */
export function useGivePlan() {
  const refresh = useRefreshMoney();
  return useMutation({
    mutationFn: ({ userId, body }: { userId: string; body: GivePlanInput }) =>
      platformApi.subscriptions.give(userId, body),
    onSuccess: () => {
      refresh();
      toast.success("Plan given");
    },
  });
}

/** Errors stay with the dialog's fields, so no toast here. */
export function usePeriodChange() {
  const refresh = useRefreshMoney();
  return useMutation({
    mutationFn: (
      change:
        | { kind: "revoke"; id: string; reason: string }
        | { kind: "restore"; id: string }
        | { kind: "end"; id: string; endsAt: string; reason: string },
    ) =>
      change.kind === "revoke"
        ? platformApi.periods.revoke(change.id, change.reason)
        : change.kind === "restore"
          ? platformApi.periods.restore(change.id)
          : platformApi.periods.end(change.id, { endsAt: change.endsAt, reason: change.reason }),
    onSuccess: (_p, change) => {
      refresh();
      toast.success(
        change.kind === "revoke" ? "Plan revoked" : change.kind === "restore" ? "Plan restored" : "End date changed",
      );
    },
  });
}
