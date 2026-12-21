"use client";

// One influencer: figures, profile and partnership; their codes and links; what the links brought;
// content; sales; their wallet; payouts.

import * as React from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Archive, Handshake, Pencil, RotateCcw, Shuffle } from "lucide-react";
import { DetailPage } from "@/components/frame/detail-page";
import { InfluencerDrawer } from "@/components/marketing/add-influencer-drawer";
import { CodesTab } from "@/components/marketing/record/codes-tab";
import { ContentTab } from "@/components/marketing/record/content-tab";
import { PayoutsTab, SalesTab } from "@/components/marketing/record/money-tabs";
import { OverviewTab } from "@/components/marketing/record/overview-tab";
import { ReferralsTab } from "@/components/marketing/record/referrals-tab";
import { WalletTab } from "@/components/marketing/record/wallet-tab";
import { StageDialog } from "@/components/marketing/stage-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/states";
import { useArchiveInfluencer, useInfluencer } from "@/lib/hooks/marketing";
import { nicheLabel, stageLabel } from "@/lib/marketing";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "codes", label: "Codes & links" },
  { id: "referrals", label: "Referrals" },
  { id: "content", label: "Content" },
  { id: "sales", label: "Sales" },
  { id: "wallet", label: "Wallet" },
  { id: "payouts", label: "Payouts" },
] as const;

export default function InfluencerPage() {
  return (
    <React.Suspense fallback={<LoadingState label="Loading the influencer…" />}>
      <InfluencerView />
    </React.Suspense>
  );
}

function InfluencerView() {
  const { id } = useParams<{ id: string }>();
  const wanted = useSearchParams().get("tab");
  const tab = TABS.find((t) => t.id === wanted)?.id ?? "overview";
  const query = useInfluencer(id);
  const archive = useArchiveInfluencer();
  const [editing, setEditing] = React.useState(false);
  const [staging, setStaging] = React.useState(false);
  const i = query.data;
  const partner = i ? i.stage === "PARTNER" || i.stage === "PAUSED" : false;

  return (
    <DetailPage
      title={i?.name ?? "Influencer"}
      subtitle={i ? `${stageLabel(i.stage)} · ${nicheLabel(i.niche)}${i.archivedAt ? " · archived" : ""}` : undefined}
      query={query}
      loadingLabel="Loading the influencer…"
      tabs={{
        label: "Influencer",
        links: TABS.map((t) => ({
          href: t.id === "overview" ? `/influencers/${id}` : `/influencers/${id}?tab=${t.id}`,
          label: t.label,
          active: t.id === tab,
        })),
      }}
      actions={
        !i ? null : i.archivedAt ? (
          <Button variant="primary" loading={archive.isPending} onClick={() => archive.mutate({ id, archive: false })}>
            <RotateCcw /> Restore
          </Button>
        ) : (
          <>
            {partner ? null : (
              <Link href={`/influencers/${id}/onboard`} className={buttonVariants({ variant: "primary" })}>
                <Handshake /> {i.stage === "ONBOARDING" ? "Continue onboarding" : "Onboard"}
              </Link>
            )}
            {partner ? (
              <Link href={`/influencers/${id}/onboard`} className={buttonVariants()}>
                <Handshake /> Partner details
              </Link>
            ) : null}
            <Button onClick={() => setEditing(true)}>
              <Pencil /> Edit profile
            </Button>
            <Button onClick={() => setStaging(true)}>
              <Shuffle /> Change stage
            </Button>
            <Button variant="dangerGhost" loading={archive.isPending} onClick={() => archive.mutate({ id, archive: true })}>
              <Archive /> Archive
            </Button>
          </>
        )
      }
    >
      {i ? (
        <>
          {tab === "overview" ? <OverviewTab influencer={i} /> : null}
          {tab === "codes" ? <CodesTab influencer={i} /> : null}
          {tab === "referrals" ? <ReferralsTab influencer={i} /> : null}
          {tab === "content" ? <ContentTab influencer={i} /> : null}
          {tab === "sales" ? <SalesTab influencer={i} /> : null}
          {tab === "wallet" ? <WalletTab influencer={i} /> : null}
          {tab === "payouts" ? <PayoutsTab influencer={i} /> : null}
        </>
      ) : null}
      {editing && i ? <InfluencerDrawer influencer={i} onClose={() => setEditing(false)} /> : null}
      {staging && i ? (
        <StageDialog influencer={{ id: i.id, name: i.name, stage: i.stage, onboarded: i.onboardedAt !== null }} onClose={() => setStaging(false)} />
      ) : null}
    </DetailPage>
  );
}
