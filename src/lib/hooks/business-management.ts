'use client';

// React Query hooks for the dashboard, businesses and users. A change refreshes what it may have
// moved: its own record and lists, the dashboard's counts, and the audit trail.

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { platformApi } from '@/lib/api/endpoints';
import type {
  ActivityRange,
  BillingMode,
  UserAdd,
  BusinessChange,
  BusinessCreate,
  BusinessDetail,
  BusinessQuery,
  BusinessTypeSave,
  Granularity,
  LiveQuery,
  MemberChange,
  Metric,
  UserChange,
  UserQuery,
} from '@/lib/api/types';
import { businessName } from '@/lib/business';
import { describeError } from '@/lib/describe-error';

function useRefresh(...keys: string[]) {
  const qc = useQueryClient();
  return () => {
    for (const key of [...keys, 'overview', 'audit']) void qc.invalidateQueries({ queryKey: [key] });
  };
}

const failed = (e: unknown) => {
  toast.error(describeError(e));
};

// ── the dashboard ──

export const useOverview = () => useQuery({ queryKey: ['overview', 'stats'], queryFn: ({ signal }) => platformApi.overview.stats(signal) });
export const useBreakdown = () => useQuery({ queryKey: ['overview', 'breakdown'], queryFn: ({ signal }) => platformApi.overview.breakdown(signal) });

export function useSeries(metric: Metric, granularity: Granularity) {
  return useQuery({
    queryKey: ['overview', 'series', metric, granularity],
    queryFn: ({ signal }) => platformApi.overview.series(metric, granularity, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAnalytics(granularity: Granularity) {
  return useQuery({
    queryKey: ['analytics', granularity],
    queryFn: ({ signal }) => platformApi.analytics(granularity, signal),
    placeholderData: keepPreviousData,
  });
}

export function useLiveBusinesses(q: LiveQuery) {
  return useQuery({
    queryKey: ['live', q],
    queryFn: ({ signal }) => platformApi.liveBusinesses(q, signal),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
}

export const useHealth = () => useQuery({ queryKey: ['health'], queryFn: ({ signal }) => platformApi.health(signal), staleTime: 0 });

// ── businesses ──

export function useBusinesses(q: BusinessQuery) {
  return useQuery({
    queryKey: ['businesses', 'list', q],
    queryFn: ({ signal }) => platformApi.businesses.list(q, signal),
    placeholderData: keepPreviousData,
  });
}

export function useActiveBusinesses(q: { range: ActivityRange; page: number; limit: number }) {
  return useQuery({
    queryKey: ['businesses', 'active', q],
    queryFn: ({ signal }) => platformApi.businesses.active(q, signal),
    placeholderData: keepPreviousData,
  });
}

export const useBusiness = (id: string) =>
  useQuery({ queryKey: ['businesses', 'detail', id], queryFn: () => platformApi.businesses.get(id), enabled: Boolean(id) });

/** Create business (pos-backend D81): errors stay with the drawer's fields, so no toast here. */
export function useCreateBusiness() {
  const refresh = useRefresh('businesses', 'users', 'keys');
  return useMutation({
    mutationFn: (body: BusinessCreate) => platformApi.businesses.create(body),
    onSuccess: (_made, { name }) => {
      refresh();
      toast.success(`${name} created with its activation key`);
    },
  });
}

const BUSINESS_DONE: Record<BusinessChange, string> = {
  SUSPEND: 'suspended',
  REACTIVATE: 'reactivated',
  ACTIVATE: 'is active now',
  CLOSE: 'closed',
  RESTORE: 'restored',
};

export function useBusinessStatus() {
  // Its Sales tab, Live Operations, its key, its phones and its plan show the hold too.
  const refresh = useRefresh('businesses', 'users', 'restaurants', 'live', 'keys', 'installs', 'account-subscription');
  return useMutation({
    mutationFn: ({ id, change, reason }: { id: string; change: BusinessChange; reason?: string }) => platformApi.businesses.setStatus(id, change, reason),
    onSuccess: (b, { change }) => {
      refresh();
      toast.success(`${businessName(b)} ${BUSINESS_DONE[change]}`);
    },
    onError: failed,
  });
}

/** One change on a business's own page, whose answer is the whole page. */
function useBusinessAction<V>(id: string, act: (v: V) => Promise<BusinessDetail>, done: string | ((b: BusinessDetail) => string)) {
  const qc = useQueryClient();
  const refresh = useRefresh('businesses', 'users');
  return useMutation({
    mutationFn: act,
    onSuccess: (b) => {
      qc.setQueryData(['businesses', 'detail', id], b);
      toast.success(typeof done === 'string' ? done : done(b));
    },
    onError: failed,
    // After a refusal too: an erase whose files are still on the disk has erased the details.
    onSettled: refresh,
  });
}

/** Opens an owner PIN reset for 24 hours; the phone offers it at its next sync. */
export const useOpenPinReset = (id: string) =>
  useBusinessAction(id, (reason: string) => platformApi.businesses.openPinReset(id, reason), 'PIN reset opened for 24 hours');
export const useCancelPinReset = (id: string) =>
  useBusinessAction(id, (ticketId: string) => platformApi.businesses.cancelPinReset(id, ticketId), 'PIN reset cancelled');
/** Errors stay with the dialog, beside its reason. */
export function useReplaceBusinessKey(id: string) {
  const qc = useQueryClient();
  const refresh = useRefresh('businesses', 'users', 'keys');
  return useMutation({
    mutationFn: (reason: string) => platformApi.businesses.replaceKey(id, reason),
    onSuccess: (b) => {
      qc.setQueryData(['businesses', 'detail', id], b);
      refresh();
      toast.success(`New key ${b.key?.shortName ?? ''} made`);
    },
  });
}
/** Its key, and what was paid for it, from the business they moved to; only the payments when it has a new key since. */
export function useBringKeyBack(id: string, what: 'key' | 'payment') {
  const plans = useRefresh('account-subscription', 'keys');
  return useBusinessAction(id, () => platformApi.businesses.bringKeyBack(id).finally(plans), `The ${what} is back`);
}
export const useEraseBusinessDetails = (id: string) => useBusinessAction(id, () => platformApi.businesses.eraseDetails(id), 'Business details erased');
/** Opens the daily copy to this one shop, or closes it (pos-backend D82). */
export const useSetDataCopy = (id: string) =>
  useBusinessAction(
    id,
    (on: boolean) => platformApi.businesses.setDataCopy(id, on),
    (b) => (b.app?.dataCopy?.chosen ? 'Daily copy opened for this shop' : 'Daily copy closed for this shop'),
  );
export const useEraseSavedData = (id: string) => useBusinessAction(id, () => platformApi.businesses.eraseSavedData(id), 'Saved data erased');

export function useMembers(id: string, q: { q?: string; removed: boolean; page: number; limit: number }) {
  return useQuery({
    queryKey: ['businesses', 'members', id, q],
    queryFn: ({ signal }) => platformApi.businesses.members(id, q, signal),
    placeholderData: keepPreviousData,
  });
}

export function useChangeMember(businessId: string) {
  const refresh = useRefresh('businesses', 'users');
  return useMutation({
    mutationFn: ({ staffId, change }: { staffId: string; change: MemberChange }) => platformApi.businesses.changeMember(businessId, staffId, change),
    onSuccess: (m) => {
      refresh();
      toast.success(`${m.name} updated`);
    },
    onError: failed,
  });
}

/** Errors stay with the dialog that made them. */
export function useChangeBrandType(businessId: string) {
  const refresh = useRefresh('businesses', 'business-types');
  return useMutation({
    mutationFn: ({ brandId, businessTypeId }: { brandId: string; businessTypeId: string }) => platformApi.businesses.changeBrandType(businessId, brandId, businessTypeId),
    onSuccess: () => {
      refresh();
      toast.success('Business type changed');
    },
  });
}

// ── business types ──

export const useBusinessTypes = () => useQuery({ queryKey: ['business-types'], queryFn: ({ signal }) => platformApi.businessTypes.list(signal) });

/** Errors stay with the form that made them. */
export function useSaveBusinessType() {
  // A rename or a move changes the "type · sub-type" every business page shows.
  const refresh = useRefresh('business-types', 'businesses');
  return useMutation({
    mutationFn: (
      v: { kind: 'new-category'; name: string } | { kind: 'new'; categoryId: string; name: string } | ({ kind: 'category' | 'type'; id: string } & BusinessTypeSave),
    ) => {
      if (v.kind === 'new-category') return platformApi.businessTypes.createCategory({ name: v.name });
      if (v.kind === 'new') return platformApi.businessTypes.create({ categoryId: v.categoryId, name: v.name });
      const { kind, id, ...body } = v;
      return kind === 'category' ? platformApi.businessTypes.updateCategory(id, body) : platformApi.businessTypes.update(id, body);
    },
    onSuccess: () => {
      refresh();
      toast.success('Business types saved');
    },
  });
}

// ── users ──

export function useUsers(q: UserQuery) {
  return useQuery({
    queryKey: ['users', 'list', q],
    queryFn: ({ signal }) => platformApi.users.list(q, signal),
    placeholderData: keepPreviousData,
  });
}

export const useUser = (id: string) => useQuery({ queryKey: ['users', 'detail', id], queryFn: () => platformApi.users.get(id), enabled: Boolean(id) });

const USER_DONE: Record<UserChange, string> = {
  BLOCK: 'blocked',
  UNBLOCK: 'unblocked',
  DELETE: 'deleted',
  RESTORE: 'restored',
  SIGN_OUT: 'signed out everywhere',
};

export function useUserStatus() {
  const refresh = useRefresh('users', 'businesses');
  return useMutation({
    mutationFn: ({ id, change, reason }: { id: string; change: UserChange; reason?: string }) => platformApi.users.setStatus(id, change, reason),
    onSuccess: (u, { change }) => {
      refresh();
      toast.success(`${u.name} ${USER_DONE[change]}`);
    },
    onError: failed,
  });
}

export function useRenameUser() {
  const refresh = useRefresh('users', 'businesses');
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => platformApi.users.rename(id, name),
    onSuccess: () => {
      refresh();
      toast.success('Name saved');
    },
    onError: failed,
  });
}

/** Add user (O3): errors stay with the drawer's fields, so no toast here. */
export function useAddUser() {
  const refresh = useRefresh('users', 'businesses', 'keys');
  return useMutation({
    mutationFn: (body: UserAdd) => platformApi.users.add(body),
    onSuccess: ({ user, key }) => {
      refresh();
      toast.success(`${user.name} added with key ${key.shortName}`);
    },
  });
}

export function useSetUserEmail() {
  const refresh = useRefresh('users');
  return useMutation({
    mutationFn: ({ id, email }: { id: string; email: string }) => platformApi.users.setEmail(id, email),
    onSuccess: () => {
      refresh();
      toast.success('Email saved');
    },
  });
}

export function useSetBilling() {
  const refresh = useRefresh('users', 'businesses', 'account-subscription');
  return useMutation({
    mutationFn: ({ id, billing }: { id: string; billing: BillingMode }) => platformApi.users.setBilling(id, billing),
    onSuccess: (u) => {
      refresh();
      toast.success(u.billing === 'MANUAL' ? 'Billing set to manual' : 'Billing set to in-app');
    },
    onError: failed,
  });
}

/** The key that waits for a user's next business. Errors stay with the dialog, beside its reason. */
export function useReplaceKey(userId: string) {
  const refresh = useRefresh('users', 'keys');
  return useMutation({
    mutationFn: (reason: string) => platformApi.users.replaceKey(userId, reason),
    onSuccess: (u) => {
      refresh();
      toast.success(`New key ${u.waitingKey?.shortName ?? ''} made; the old one is revoked`);
    },
  });
}
