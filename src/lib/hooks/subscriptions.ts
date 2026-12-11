"use client";

// Subscriptions (EATINSTA_O3 §6.6): plans, payments and the new-store payment mode.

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
  PaymentQuery,
  PlanInput,
  StorePaymentMode,
} from "@/lib/api/types";
import { describeError } from "@/lib/describe-error";

function useRefresh() {
  const qc = useQueryClient();
  return () => {
    for (const key of ["plans", "payment-mode", "app-purchase", "audit"])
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
