"use client";

// Influencers: the research list and every partner (EATINSTA_INFLUENCER_MARKETING_DESIGN.md), in
// All Users' frame. The band counts the pipeline against the plan: 100 researched, 30 shortlisted.

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ExternalLink,
  Handshake,
  ListChecks,
  MessagesSquare,
  RotateCcw,
  Search,
  Shuffle,
  UserPlus,
} from "lucide-react";
import { ExportButton } from "@/components/admin/export-button";
import { ListPage } from "@/components/frame/list-page";
import { MetricBand, MetricCard } from "@/components/frame/metric-card";
import { InfluencerDrawer } from "@/components/marketing/add-influencer-drawer";
import { ChannelsCell, InfluencerCell, openOnRowClick } from "@/components/marketing/cells";
import { StageDialog } from "@/components/marketing/stage-dialog";
import { StageBadge } from "@/components/status/badges";
import { Button } from "@/components/ui/button";
import { RowMenu, RowMenuItem, RowMenuSeparator } from "@/components/ui/menu";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { rupees } from "@/lib/analytics/format";
import { platformApi } from "@/lib/api/endpoints";
import type { AudienceFit, InfluencerNiche, InfluencerQuery, InfluencerRow, InfluencerStage } from "@/lib/api/types";
import { formatCount } from "@/lib/format";
import { useListState } from "@/lib/hooks/list-state";
import { useArchiveInfluencer, useInfluencers } from "@/lib/hooks/marketing";
import { FITS, NICHES, STAGES, nicheLabel, percent, stageLabel } from "@/lib/marketing";

type Sort = NonNullable<InfluencerQuery["sort"]>;
type Platform = NonNullable<InfluencerQuery["platform"]>;

const FIT_LABEL: Record<AudienceFit, string> = { HIGH: "High", MEDIUM: "Medium", LOW: "Low" };
const ONBOARDABLE = new Set<InfluencerStage>(["SHORTLISTED", "CONTACTED", "NEGOTIATING", "ONBOARDING", "RESEARCHING"]);

export default function InfluencersPage() {
  const router = useRouter();
  const list = useListState();
  const [stage, setStage] = React.useState<"all" | InfluencerStage>("all");
  const [platform, setPlatform] = React.useState<"all" | Platform>("all");
  const [niche, setNiche] = React.useState<"all" | InfluencerNiche>("all");
  const [fit, setFit] = React.useState<"all" | AudienceFit>("all");
  const [status, setStatus] = React.useState<"active" | "archived">("active");
  const [sort, setSort] = React.useState<Sort>("newest");
  const [adding, setAdding] = React.useState(false);
  const [staging, setStaging] = React.useState<InfluencerRow | null>(null);
  const archive = useArchiveInfluencer();

  const filters: InfluencerQuery = {
    q: list.q,
    stage: stage === "all" ? undefined : stage,
    platform: platform === "all" ? undefined : platform,
    niche: niche === "all" ? undefined : niche,
    fit: fit === "all" ? undefined : fit,
    archived: status === "archived",
    sort,
  };
  const query = useInfluencers({ ...filters, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];
  const counts = query.data?.stageCounts;
  const narrowed = list.q || stage !== "all" || platform !== "all" || niche !== "all" || fit !== "all" || status !== "active";
  const sum = (...s: InfluencerStage[]) => (counts ? formatCount(s.reduce((n, k) => n + counts[k], 0)) : "—");
  const researched = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : null;

  return (
    <>
      <ListPage
        title="Influencers"
        subtitle="Creators we research, sign and pay"
        band={
          <MetricBand>
            <MetricCard icon={Search} label="Researched" value={researched === null ? "—" : formatCount(researched)} hint="Plan: 100 creators" />
            <MetricCard icon={ListChecks} tone="info" label="Shortlisted or further" value={sum("SHORTLISTED", "CONTACTED", "NEGOTIATING", "ONBOARDING", "PARTNER", "PAUSED")} hint="Plan: 30 with the right audience" />
            <MetricCard icon={MessagesSquare} tone="warning" label="In talks" value={sum("CONTACTED", "NEGOTIATING", "ONBOARDING")} hint="Contacted, negotiating or onboarding" />
            <MetricCard icon={Handshake} tone="success" label="Partners" value={sum("PARTNER")} hint={counts && counts.PAUSED > 0 ? `${formatCount(counts.PAUSED)} paused` : "Their codes work"} />
          </MetricBand>
        }
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: "Search name, handle, city…",
          label: "Search influencers",
        }}
        filters={[
          {
            label: "Stage",
            value: stage,
            none: "all",
            onChange: list.refilter(setStage),
            options: [{ value: "all", label: "All" }, ...STAGES],
          },
          {
            label: "Platform",
            value: platform,
            none: "all",
            onChange: list.refilter(setPlatform),
            options: [
              { value: "all", label: "All" },
              { value: "YOUTUBE", label: "YouTube" },
              { value: "INSTAGRAM", label: "Instagram" },
            ],
          },
          {
            label: "Niche",
            value: niche,
            none: "all",
            onChange: list.refilter(setNiche),
            options: [{ value: "all", label: "All" }, ...NICHES],
          },
          {
            label: "Reaches restaurant owners",
            value: fit,
            none: "all",
            onChange: list.refilter(setFit),
            options: [{ value: "all", label: "All" }, ...FITS],
          },
          {
            label: "Status",
            value: status,
            none: "active",
            onChange: list.refilter(setStatus),
            options: [
              { value: "active", label: "Active" },
              { value: "archived", label: "Archived" },
            ],
          },
          {
            label: "Sort by",
            value: sort,
            none: "newest",
            onChange: list.refilter(setSort),
            options: [
              { value: "newest", label: "Newest" },
              { value: "name", label: "Name" },
              { value: "youtube", label: "YouTube subscribers" },
              { value: "instagram", label: "Instagram followers" },
            ],
          },
        ]}
        actions={
          <>
            <Button onClick={() => router.push("/influencers/onboard")}>
              <Handshake /> Onboard influencer
            </Button>
            <Button variant="primary" onClick={() => setAdding(true)}>
              <UserPlus /> Add influencer
            </Button>
            <ExportButton
              name="influencers.csv"
              limit={200}
              load={(limit) => platformApi.marketing.influencers.list({ ...filters, limit })}
              toRow={(i) => ({
                Name: i.name,
                Stage: stageLabel(i.stage),
                Niche: nicheLabel(i.niche),
                "YouTube handle": i.youtubeHandle,
                "YouTube subscribers": i.youtubeSubscribers,
                "Instagram handle": i.instagramHandle,
                "Instagram followers": i.instagramFollowers,
                "Engagement %": i.engagementPercent,
                "Reaches restaurant owners": i.audienceFit ? FIT_LABEL[i.audienceFit] : null,
                City: i.city,
                "Commission %": i.commissionPercent,
                Clicks: i.stats.clicks,
                Sales: i.stats.sales,
                "Revenue (₹)": i.stats.revenueMinor / 100,
                "Owed (₹)": i.stats.owedMinor / 100,
                Added: i.createdAt,
              })}
            />
          </>
        }
        query={query}
        isEmpty={rows.length === 0}
        empty={
          narrowed
            ? { title: "No influencers match", description: "Search by name, handle, city or email." }
            : {
                title: "No influencers yet",
                description: "Add the creators the team is researching. Prefer ones whose audience includes restaurant owners.",
                action: (
                  <Button variant="primary" size="sm" onClick={() => setAdding(true)}>
                    <UserPlus /> Add influencer
                  </Button>
                ),
              }
        }
        pagination={list.pagination(query.data?.total ?? 0)}
      >
        <Table>
          <THead>
            <tr>
              <TH>Influencer</TH>
              <TH>Channels</TH>
              <TH className="hidden lg:table-cell">Audience</TH>
              <TH>Stage</TH>
              <TH align="right" className="hidden xl:table-cell">Commission</TH>
              <TH align="right" className="hidden min-[1600px]:table-cell">Clicks</TH>
              <TH align="right">Sales</TH>
              <TH align="right" className="hidden lg:table-cell">Owed</TH>
              <TH className="w-12" align="right">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <tbody>
            {rows.map((i) => (
              <TR key={i.id} className="cursor-pointer" onClick={openOnRowClick(() => router.push(`/influencers/${i.id}`))}>
                <TD className="max-w-64">
                  <InfluencerCell influencer={i} />
                </TD>
                <TD>
                  <ChannelsCell influencer={i} />
                </TD>
                <TD className="hidden whitespace-nowrap lg:table-cell">
                  <span className="block text-[12.5px]">{i.audienceFit ? `${FIT_LABEL[i.audienceFit]} owner reach` : <span className="text-fg-subtle">Not checked</span>}</span>
                  {i.engagementPercent !== null ? <span className="tabular block text-[11.5px] text-fg-muted">{percent(i.engagementPercent)} engagement</span> : null}
                </TD>
                <TD>
                  <StageBadge stage={i.stage} />
                </TD>
                <TD align="right" className="tabular hidden xl:table-cell">
                  {percent(i.commissionPercent)}
                </TD>
                <TD align="right" className="tabular hidden font-semibold min-[1600px]:table-cell">
                  {formatCount(i.stats.clicks)}
                </TD>
                <TD align="right" className="tabular font-semibold">
                  {formatCount(i.stats.sales)}
                </TD>
                <TD align="right" className="tabular hidden font-semibold lg:table-cell">
                  {i.stats.owedMinor > 0 ? rupees(i.stats.owedMinor) : "—"}
                </TD>
                <TD align="right">
                  <RowMenu label={`Actions for ${i.name}`}>
                    <RowMenuItem onSelect={() => router.push(`/influencers/${i.id}`)}>
                      <ExternalLink /> View details
                    </RowMenuItem>
                    {i.archivedAt ? (
                      <RowMenuItem onSelect={() => archive.mutate({ id: i.id, archive: false })}>
                        <RotateCcw /> Restore
                      </RowMenuItem>
                    ) : (
                      <>
                        {ONBOARDABLE.has(i.stage) ? (
                          <RowMenuItem onSelect={() => router.push(`/influencers/${i.id}/onboard`)}>
                            <Handshake /> {i.stage === "ONBOARDING" ? "Continue onboarding" : "Onboard"}
                          </RowMenuItem>
                        ) : null}
                        <RowMenuItem onSelect={() => setStaging(i)}>
                          <Shuffle /> Change stage
                        </RowMenuItem>
                        <RowMenuSeparator />
                        <RowMenuItem danger onSelect={() => archive.mutate({ id: i.id, archive: true })}>
                          <Archive /> Archive
                        </RowMenuItem>
                      </>
                    )}
                  </RowMenu>
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      </ListPage>
      {adding ? <InfluencerDrawer onClose={() => setAdding(false)} onSaved={(r) => router.push(`/influencers/${r.id}`)} /> : null}
      {staging ? (
        <StageDialog
          influencer={{ id: staging.id, name: staging.name, stage: staging.stage, onboarded: staging.onboardedAt !== null }}
          onClose={() => setStaging(null)}
        />
      ) : null}
    </>
  );
}
