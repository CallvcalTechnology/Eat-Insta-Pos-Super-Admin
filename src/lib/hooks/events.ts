"use client";

// Activity events (pos-backend events.service.ts, D62): what owners did around sign-up, plans and
// payments, and what our admins did to their plans.

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { platformApi } from "@/lib/api/endpoints";
import type { EventQuery } from "@/lib/api/types";

export const useEvents = (q: EventQuery, enabled = true) =>
  useQuery({
    queryKey: ["events", q],
    queryFn: ({ signal }) => platformApi.events.list(q, signal),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useEventSummary = (q: { from?: string; to?: string }) =>
  useQuery({
    queryKey: ["events", "summary", q],
    queryFn: () => platformApi.events.summary(q),
  });

export const useEventNames = () =>
  useQuery({
    queryKey: ["events", "names"],
    queryFn: () => platformApi.events.names(),
    staleTime: Infinity,
  });
