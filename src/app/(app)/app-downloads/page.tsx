"use client";

// App downloads (pos-backend D78): the Android app files the website's Download buttons give out.
// Upload one and it is on the website; earlier ones stay to go back to. In the Discount coupons frame.

import * as React from "react";
import { Upload } from "lucide-react";
import { AppReleaseTable } from "@/components/apps/app-release-table";
import { AppUploadDialog } from "@/components/apps/app-upload-dialog";
import { ListPage } from "@/components/frame/list-page";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm";
import type { AppRelease, AppReleaseWarning, ReferralApp } from "@/lib/api/types";
import { releaseName, warningsIn } from "@/lib/app-releases";
import { useAppReleases, usePublishAppRelease, useWithdrawAppRelease } from "@/lib/hooks/app-releases";
import { useListState } from "@/lib/hooks/list-state";
import { APP_LABEL } from "@/lib/marketing";

const APPS = (Object.keys(APP_LABEL) as ReferralApp[]).map((value) => ({ value, label: APP_LABEL[value] }));

export default function AppDownloadsPage() {
  const list = useListState();
  const [app, setApp] = React.useState<"all" | ReferralApp>("all");
  const [uploading, setUploading] = React.useState(false);
  const [asking, setAsking] = React.useState<{ release: AppRelease; warnings: AppReleaseWarning[] } | null>(null);
  const [leaving, setLeaving] = React.useState<AppRelease | null>(null);
  const publish = usePublishAppRelease();
  const withdraw = useWithdrawAppRelease();
  const query = useAppReleases({ app: app === "all" ? undefined : app, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];

  // Awaited, not a callback of mutate(): that one is dropped when a second file is put on before the first answer.
  const put = async (release: AppRelease, acceptWarnings: boolean) => {
    try {
      await publish.mutateAsync({ id: release.id, acceptWarnings });
      // Only its own question: another file's may have opened meanwhile.
      setAsking((open) => (open?.release.id === release.id ? null : open));
    } catch (err) {
      const warnings = warningsIn(err);
      if (warnings) setAsking({ release, warnings });
    }
  };
  const uploadButton = (size: "sm" | "md") => (
    <Button variant="primary" size={size} onClick={() => setUploading(true)}>
      <Upload /> Upload APK
    </Button>
  );

  return (
    <>
      <ListPage
        title="App downloads"
        subtitle="The Android app files the website gives out"
        filters={[
          {
            label: "App",
            value: app,
            none: "all",
            onChange: list.refilter(setApp),
            options: [{ value: "all", label: "All" }, ...APPS],
          },
        ]}
        actions={uploadButton("md")}
        query={query}
        isEmpty={rows.length === 0}
        empty={{
          title: app === "all" ? "No app files yet" : `No ${APP_LABEL[app]} file yet`,
          description: "Upload the APK, and the website's Download button gives it out. Until then the button opens WhatsApp.",
          action: uploadButton("sm"),
        }}
        pagination={list.pagination(query.data?.total ?? 0)}
        skeleton={{ cols: [4, 4, 2, 4, 3, 1], rowHeight: 62 }}
      >
        <AppReleaseTable
          rows={rows}
          busyId={publish.isPending ? publish.variables.id : undefined}
          onPublish={(r) => void put(r, false)}
          onWithdraw={setLeaving}
        />
      </ListPage>
      {uploading ? (
        <AppUploadDialog
          onClose={() => setUploading(false)}
          onDone={(result) => {
            setUploading(false);
            if (result.warnings.length > 0) setAsking(result);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={asking !== null}
        onOpenChange={(o) => !o && setAsking(null)}
        title={asking ? `Put ${releaseName(asking.release)} on the website?` : ""}
        description={
          <>
            <p>The file is uploaded, but not on the website yet:</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              {asking?.warnings.map((w) => (
                <li key={w.code}>{w.text}</li>
              ))}
            </ul>
          </>
        }
        confirmLabel="Put it on anyway"
        tone="danger"
        loading={publish.isPending}
        onConfirm={() => asking && void put(asking.release, true)}
      />
      <ConfirmDialog
        open={leaving !== null}
        onOpenChange={(o) => !o && setLeaving(null)}
        title={leaving ? `Take ${releaseName(leaving)} off the website?` : ""}
        description="The website's Download button opens WhatsApp instead, until a file is put on again. Phones that have the app keep it."
        confirmLabel="Take it off"
        tone="danger"
        loading={withdraw.isPending}
        onConfirm={() => leaving && withdraw.mutate(leaving.id, { onSettled: () => setLeaving(null) })}
      />
    </>
  );
}
