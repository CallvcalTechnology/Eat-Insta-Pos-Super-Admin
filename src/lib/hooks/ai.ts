'use client';

// React Query hooks for the AI assistant pages: settings and provider cards, and usage.

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { platformApi } from '@/lib/api/endpoints';
import type { AiPackInput, AiProviderChange, AiProviderKind, AiSettingsChange } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';

const KEY = ['ai-settings'];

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
  return useMutation({
    mutationFn: (body: AiSettingsChange) => platformApi.ai.update(body),
    onSuccess: () => {
      refresh();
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

const PACKS = ['ai-packs'];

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
