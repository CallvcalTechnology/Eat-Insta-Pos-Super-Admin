"use client";

// Influencer marketing: the console's reads and changes. Every change refreshes what it can move
// (an influencer's record, the lists, the overview, the audit trail). Mutations that belong to a
// form leave their errors to it; the rest toast them.

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { platformApi } from "@/lib/api/endpoints";
import type {
  AppLink,
  AppLinkChange,
  CodesInput,
  CouponQuery,
  InfluencerChange,
  InfluencerDetail,
  InfluencerProfileInput,
  InfluencerQuery,
  MarketingPeriod,
  PayoutInput,
  PayoutQuery,
  ProgramChange,
  SaleQuery,
} from "@/lib/api/types";
import { describeError } from "@/lib/describe-error";

const api = platformApi.marketing;
const KEYS = ["marketing-overview", "influencers", "influencer", "coupons", "affiliate-sales", "payouts", "payout-preview", "influencer-wallet", "influencer-referrals", "audit"];

function useRefresh() {
  const qc = useQueryClient();
  return () => {
    for (const key of KEYS) void qc.invalidateQueries({ queryKey: [key] });
  };
}

/** The record as the server now has it, straight into the cache, then everything else refreshed. */
function useRecordUpdate() {
  const qc = useQueryClient();
  const refresh = useRefresh();
  return (record: InfluencerDetail) => {
    qc.setQueryData(["influencer", record.id], record);
    refresh();
  };
}

export const useMarketingOverview = (period: MarketingPeriod) =>
  useQuery({
    queryKey: ["marketing-overview", period],
    queryFn: ({ signal }) => api.overview(period, signal),
    placeholderData: keepPreviousData,
  });

export const useProgram = () => useQuery({ queryKey: ["marketing-program"], queryFn: () => api.program.get() });

export function useSaveProgram() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (change: ProgramChange) => api.program.save(change),
    onSuccess: (program) => {
      qc.setQueryData(["marketing-program"], program);
      void qc.invalidateQueries({ queryKey: ["audit"] });
      toast.success("Program settings saved");
    },
  });
}

export const useInfluencers = (q: InfluencerQuery) =>
  useQuery({
    queryKey: ["influencers", q],
    queryFn: ({ signal }) => api.influencers.list(q, signal),
    placeholderData: keepPreviousData,
  });

export const useInfluencer = (id: string | undefined) =>
  useQuery({
    queryKey: ["influencer", id],
    queryFn: () => api.influencers.get(id!),
    enabled: Boolean(id),
  });

/** Errors stay with the form. */
export function useAddInfluencer() {
  const update = useRecordUpdate();
  return useMutation({
    mutationFn: (body: InfluencerProfileInput) => api.influencers.create(body),
    onSuccess: (record) => {
      update(record);
      toast.success(`${record.name} added`);
    },
  });
}

/** Errors stay with the form; `quiet` skips the toast (onboarding saves each step). */
export function useUpdateInfluencer() {
  const update = useRecordUpdate();
  return useMutation({
    mutationFn: ({ id, change }: { id: string; change: InfluencerChange; quiet?: boolean }) => api.influencers.update(id, change),
    onSuccess: (record, { quiet }) => {
      update(record);
      if (!quiet) toast.success(`${record.name} saved`);
    },
  });
}

export function useArchiveInfluencer() {
  const update = useRecordUpdate();
  return useMutation({
    mutationFn: ({ id, archive }: { id: string; archive: boolean }) => (archive ? api.influencers.archive(id) : api.influencers.restore(id)),
    onSuccess: (record) => {
      update(record);
      toast.success(record.archivedAt ? `${record.name} archived` : `${record.name} restored`);
    },
    onError: (e) => toast.error(describeError(e)),
  });
}

/** Errors stay with the onboarding screen, which lists what is missing. */
export function useFinishOnboarding() {
  const update = useRecordUpdate();
  return useMutation({
    mutationFn: (id: string) => api.influencers.finishOnboarding(id),
    onSuccess: (record) => {
      update(record);
      toast.success(`${record.name} is now a partner`);
    },
  });
}

/** Errors stay with the form's fields. */
export function useCreateCodes() {
  const update = useRecordUpdate();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: CodesInput }) => api.influencers.createCodes(id, body),
    onSuccess: (record) => {
      update(record);
      toast.success("Codes and link made");
    },
  });
}

export function useGoLive() {
  const update = useRecordUpdate();
  return useMutation({
    mutationFn: ({ id, at }: { id: string; at: string | null }) => api.influencers.goLive(id, at),
    onSuccess: (record) => {
      update(record);
      toast.success(record.goesLiveAt ? "Go-live time saved" : "Codes taken off air");
    },
    onError: (e) => toast.error(describeError(e)),
  });
}

export function useAddPost() {
  const update = useRecordUpdate();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: { url: string; title: string | null; postedOn: string | null } }) => api.influencers.addPost(id, body),
    onSuccess: (record) => {
      update(record);
      toast.success("Content added");
    },
  });
}

export function useRemovePost() {
  const update = useRecordUpdate();
  return useMutation({
    mutationFn: ({ id, postId }: { id: string; postId: string }) => api.influencers.removePost(id, postId),
    onSuccess: (record) => {
      update(record);
      toast.success("Content removed");
    },
    onError: (e) => toast.error(describeError(e)),
  });
}

export const useCoupons = (q: CouponQuery) =>
  useQuery({
    queryKey: ["coupons", q],
    queryFn: ({ signal }) => api.coupons.list(q, signal),
    placeholderData: keepPreviousData,
  });

export function useUpdateCoupon() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, change }: { id: string; change: { paused?: boolean; maxUses?: number | null }; code: string }) => api.coupons.update(id, change),
    onSuccess: (_r, { change, code }) => {
      refresh();
      toast.success(change.paused === undefined ? `${code} saved` : change.paused ? `${code} paused` : `${code} resumed`);
    },
    onError: (e) => toast.error(describeError(e)),
  });
}

/** Errors stay with the dialog's field. */
export function useReplaceCoupon() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, code }: { id: string; code: string }) => api.coupons.replace(id, code),
    onSuccess: (_r, { code }) => {
      refresh();
      toast.success(`Replaced with ${code.toUpperCase()}`);
    },
  });
}

export const useAffiliateSales = (q: SaleQuery) =>
  useQuery({
    queryKey: ["affiliate-sales", q],
    queryFn: ({ signal }) => api.sales.list(q, signal),
    placeholderData: keepPreviousData,
  });

export function useRefundSale() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api.sales.refund(id, reason),
    onSuccess: () => {
      refresh();
      toast.success("Sale marked refunded; its commission is cancelled");
    },
    onError: (e) => toast.error(describeError(e)),
  });
}

export const usePayouts = (q: PayoutQuery) =>
  useQuery({
    queryKey: ["payouts", q],
    queryFn: ({ signal }) => api.payouts.list(q, signal),
    placeholderData: keepPreviousData,
  });

export const usePayoutPreview = (influencerId: string | null) =>
  useQuery({
    queryKey: ["payout-preview", influencerId],
    queryFn: () => api.payouts.preview(influencerId!),
    enabled: Boolean(influencerId),
  });

/** Errors stay with the dialog. */
export function useCreatePayout() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: PayoutInput) => api.payouts.create(body),
    onSuccess: () => {
      refresh();
      toast.success("Payout recorded");
    },
  });
}

export function useCancelPayout() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api.payouts.cancel(id, reason),
    onSuccess: () => {
      refresh();
      toast.success("Payout cancelled; its sales are payable again");
    },
    onError: (e) => toast.error(describeError(e)),
  });
}

// ── Referrals, wallets and app links (backend D69) ──

export const useInfluencerReferrals = (id: string, period: MarketingPeriod) =>
  useQuery({
    queryKey: ["influencer-referrals", id, period],
    queryFn: () => api.influencers.referrals(id, period),
    placeholderData: keepPreviousData,
  });

export const useInfluencerWallet = (id: string, page: number) =>
  useQuery({
    queryKey: ["influencer-wallet", id, page],
    queryFn: () => api.influencers.wallet(id, page),
    placeholderData: keepPreviousData,
  });

/** Errors stay with the dialog's fields. */
export function useAdjustWallet() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, amountMinor, note }: { id: string; amountMinor: number; note: string }) => api.influencers.adjust(id, { amountMinor, note }),
    onSuccess: (_w, { amountMinor }) => {
      refresh();
      toast.success(amountMinor > 0 ? "Added to the wallet" : "Taken from the wallet");
    },
  });
}

export const useAppLinks = () => useQuery({ queryKey: ["marketing-apps"], queryFn: () => api.apps.list() });

/** Errors stay with the form. */
export function useSaveAppLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ app, change }: { app: AppLink["app"]; change: AppLinkChange }) => api.apps.save(app, change),
    onSuccess: (saved) => {
      qc.setQueryData<AppLink[]>(["marketing-apps"], (all) => all?.map((a) => (a.app === saved.app ? saved : a)));
      void qc.invalidateQueries({ queryKey: ["audit"] });
      toast.success(`${saved.name} links saved`);
    },
  });
}
