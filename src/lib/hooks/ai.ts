'use client';

// React Query hooks for the AI assistant pages: settings and provider cards, and usage.

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { platformApi } from '@/lib/api/endpoints';
import type { AiLearningChange, AiLearningProductQuery, AiModelPrice, AiPackInput, AiPriceTable, AiProviderChange, AiProviderKind, AiSettingsChange } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';

const KEY = ['ai-settings'];
const PACKS = ['ai-packs'];

function useRefresh() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: KEY });
    void qc.invalidateQueries({ queryKey: ['audit'] });
  };
}

const failed = (e: unknown) => toast.error(describeError(e));

export function useAiSettings() {
  return useQuery({ queryKey: KEY, queryFn: platformApi.ai.get });
}

export function useSaveAiSettings() {
  const refresh = useRefresh();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AiSettingsChange) => platformApi.ai.update(body),
    onSuccess: () => {
      refresh();
      // The wallet's fees are part of each top-up's price.
      void qc.invalidateQueries({ queryKey: PACKS });
      toast.success('AI settings saved');
    },
    onError: failed,
  });
}

/** Errors are left to the card, which shows field errors beside the inputs. */
export function useSaveAiProvider() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ kind, body }: { kind: AiProviderKind; body: AiProviderChange }) => platformApi.ai.updateProvider(kind, body),
    onSuccess: () => {
      refresh();
      toast.success('Provider saved');
    },
  });
}

export function useAiModels() {
  return useMutation({
    mutationFn: ({ kind, apiKey }: { kind: AiProviderKind; apiKey?: string }) => platformApi.ai.models(kind, apiKey),
    onError: failed,
  });
}

export function useTestAiProvider() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ kind, model }: { kind: AiProviderKind; model?: string }) => platformApi.ai.test(kind, model),
    onSuccess: (s, { kind }) => {
      refresh();
      const card = s.providers.find((p) => p.kind === kind);
      if (card?.lastTest?.ok) toast.success(`Working · answered in ${card.lastTest.latencyMs ?? 0} ms`);
      else toast.error(card?.lastTest?.error ?? 'The test failed');
    },
    onError: failed,
  });
}

export function useAiUsage(range: { from?: string; to?: string }) {
  return useQuery({
    queryKey: ['ai-usage', range.from ?? '', range.to ?? ''],
    queryFn: ({ signal }) => platformApi.ai.usage(range, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAiPacks() {
  return useQuery({ queryKey: PACKS, queryFn: ({ signal }) => platformApi.ai.packs(signal) });
}

/** Errors are left to the form, which shows field errors beside the inputs. */
export function useSaveAiPack() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: Partial<AiPackInput> }) =>
      id ? platformApi.ai.updatePack(id, body) : platformApi.ai.createPack(body as AiPackInput),
    onSuccess: (_p, { id }) => {
      void qc.invalidateQueries({ queryKey: PACKS });
      void qc.invalidateQueries({ queryKey: ['audit'] });
      toast.success(id ? 'Pack saved' : 'Pack added');
    },
  });
}

// ── an account's wallet (D90) ──

const walletKey = (userId: string) => ['ai-wallet', userId];

export function useAiWallet(userId: string) {
  return useQuery({ queryKey: walletKey(userId), queryFn: ({ signal }) => platformApi.ai.wallet(userId, signal) });
}

/** Errors are left to the form. */
export function useAdjustAiWallet(userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { amountMinor: number; note: string }) => platformApi.ai.adjustWallet(userId, body),
    onSuccess: (wallet) => {
      qc.setQueryData(walletKey(userId), wallet);
      void qc.invalidateQueries({ queryKey: ['audit'] });
      toast.success('Wallet adjusted');
    },
  });
}

// ── model prices (D63) ──

const pricesKey = (kind: AiProviderKind) => ['ai-prices', kind];

export function useAiPrices(kind: AiProviderKind) {
  return useQuery({ queryKey: pricesKey(kind), queryFn: ({ signal }) => platformApi.ai.prices(kind, signal) });
}

function usePriceChange<A>(kind: AiProviderKind, run: (a: A) => Promise<AiPriceTable>, done: (t: AiPriceTable) => string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (table) => {
      qc.setQueryData(pricesKey(kind), table);
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ['audit'] });
      const line = done(table);
      if (line) toast.success(line);
    },
    onError: failed,
  });
}

/** "Check now": reads the official pricing page and applies it. */
export function useRefreshAiPrices(kind: AiProviderKind) {
  return usePriceChange<void>(kind, () => platformApi.ai.refreshPrices(kind), (t) => {
    const r = t.lastRun;
    if (!r) return null;
    if (r.outcome === 'FAILED') {
      toast.error(`Could not read the pricing page: ${r.message ?? 'unknown error'}`);
      return null;
    }
    return r.changed + r.added === 0 ? 'Prices checked: no change' : `Prices checked: ${r.changed} changed, ${r.added} added`;
  });
}

/** Errors are left to the form. */
export function useSetAiPrice(kind: AiProviderKind) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ model, price }: { model: string; price: AiModelPrice }) => platformApi.ai.setPrice(kind, model, price),
    onSuccess: (table) => {
      qc.setQueryData(pricesKey(kind), table);
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ['audit'] });
      toast.success('Price saved');
    },
  });
}

export function useOfficialAiPrice(kind: AiProviderKind) {
  return usePriceChange<string>(kind, (model) => platformApi.ai.officialPrice(kind, model), () => 'Price handed back to the daily check');
}

// ── the product learning job (D89) ──

const LEARNING = ['ai-learning'];

/** Asks again every few seconds while a run is going, so that its numbers move. */
export function useAiLearning() {
  return useQuery({
    queryKey: LEARNING,
    queryFn: ({ signal }) => platformApi.ai.learning(signal),
    refetchInterval: (q) => (q.state.data?.running ? 3_000 : 60_000),
  });
}

/** `version` changes when a run did something, so the table shows it. */
export function useAiLearningProducts(q: AiLearningProductQuery, version: string) {
  return useQuery({
    queryKey: ['ai-learning-products', q, version],
    queryFn: ({ signal }) => platformApi.ai.learningProducts(q, signal),
    placeholderData: keepPreviousData,
  });
}

export function useSaveAiLearning() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AiLearningChange) => platformApi.ai.updateLearning(body),
    onSuccess: (data) => {
      qc.setQueryData(LEARNING, data);
      void qc.invalidateQueries({ queryKey: ['audit'] });
      toast.success('Product learning saved');
    },
    onError: failed,
  });
}

/** "Run now". The answer comes when the run has started. */
export function useRunAiLearning() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: platformApi.ai.runLearning,
    onSuccess: (data) => {
      qc.setQueryData(LEARNING, data);
      void qc.invalidateQueries({ queryKey: ['audit'] });
      toast.success('Run started');
    },
    onError: (e) => {
      failed(e);
      void qc.invalidateQueries({ queryKey: LEARNING });
    },
  });
}

export function useLearnAgain() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: platformApi.ai.learnAgain,
    onSuccess: ({ count }) => {
      void qc.invalidateQueries({ queryKey: LEARNING });
      void qc.invalidateQueries({ queryKey: ['ai-learning-products'] });
      void qc.invalidateQueries({ queryKey: ['audit'] });
      toast.success(`${count} ${count === 1 ? 'product waits' : 'products wait'} for the next run`);
    },
    onError: failed,
  });
}
