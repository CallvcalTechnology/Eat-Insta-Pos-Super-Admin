"use client";

// The website's app files (pos-backend D78): the list, sending one, and which one is live.

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { platformApi } from "@/lib/api/endpoints";
import type { AppReleaseQuery } from "@/lib/api/types";
import { releaseName, warningsIn } from "@/lib/app-releases";
import { describeError } from "@/lib/describe-error";

export const useAppReleases = (q: AppReleaseQuery) =>
  useQuery({
    queryKey: ["app-releases", q],
    queryFn: ({ signal }) => platformApi.appReleases.list(q, signal),
    placeholderData: keepPreviousData,
  });

function useRefresh() {
  const qc = useQueryClient();
  return () => {
    for (const key of ["app-releases", "audit"]) void qc.invalidateQueries({ queryKey: [key] });
  };
}

/** Errors stay in the dialog, so no toast for them here. */
export function useUploadAppRelease() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ file, ...options }: { file: File; onProgress: (sent: number) => void; signal: AbortSignal }) =>
      platformApi.appReleases.upload(file, options),
    onSuccess: ({ release }) => {
      if (release.status === "LIVE") toast.success(`${releaseName(release)} is on the website`);
    },
    // Also after a cancel or a lost line: the server may have had the whole file by then.
    onSettled: refresh,
  });
}

/** A file with warnings comes back as an error that [warningsIn] reads; the page asks, and no toast is shown. */
export function usePublishAppRelease() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, acceptWarnings }: { id: string; acceptWarnings: boolean }) => platformApi.appReleases.publish(id, acceptWarnings),
    onSuccess: (release) => toast.success(`${releaseName(release)} is on the website`),
    onError: (e) => {
      if (!warningsIn(e)) toast.error(describeError(e));
    },
    // Also after an error: the list was behind, for one when the file is no longer kept.
    onSettled: refresh,
  });
}

export function useWithdrawAppRelease() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => platformApi.appReleases.withdraw(id),
    onSuccess: (release) => toast.success(`${releaseName(release)} is off the website`),
    onError: (e) => toast.error(describeError(e)),
    onSettled: refresh,
  });
}
