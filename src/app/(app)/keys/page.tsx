"use client";

// Activation keys: the keys we give to pilot restaurants, newest first. The
// frame is ListPage; this page only fills it.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, ExternalLink, Plus } from "lucide-react";
import { ListPage } from "@/components/frame/list-page";
import { RevokeKeyDialog } from "@/components/keys/revoke-key-dialog";
import { KeyStatusBadge, RestaurantsBadge } from "@/components/status/badges";
import { RecordLink } from "@/components/shell/record-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { RowMenu, RowMenuItem, RowMenuSeparator } from "@/components/ui/menu";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import {
  displayText,
  formatDate,
  formatPhone,
  relativeTime,
} from "@/lib/format";
import { useListState } from "@/lib/hooks/list-state";
import { useKeys } from "@/lib/hooks/keys";
import type { KeyStatus, KeySummary } from "@/lib/api/types";

type StatusFilter = "all" | KeyStatus;

export default function KeysPage() {
  const router = useRouter();
  const list = useListState();
  const { q } = list;
  const [status, setStatus] = React.useState<StatusFilter>("all");

  const query = useKeys({
    q,
    status: status === "all" ? undefined : status,
    page: list.page,
    limit: list.limit,
  });
  const rows = query.data?.items ?? [];

  const [revoking, setRevoking] = React.useState<KeySummary | null>(null);

  return (
    <>
      <ListPage
        title="Activation keys"
        subtitle="Every account's key. Keys are made with their account, in Users › Add user."
        actions={
          <Link
            href="/users?add=1"
            className={buttonVariants({ variant: "primary" })}
          >
            <Plus /> Add user
          </Link>
        }
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: "Search keys…",
          label: "Search keys",
        }}
        filters={[
          {
            label: "Status",
            value: status,
            none: "all",
            onChange: list.refilter(setStatus),
            options: [
              { value: "all", label: "All" },
              { value: "ACTIVE", label: "Active" },
              { value: "REVOKED", label: "Revoked" },
            ],
          },
        ]}
        query={query}
        isEmpty={rows.length === 0}
        empty={
          q
            ? {
                title: `No keys match “${q}”`,
                description: "Search by short name, who it is for, or phone.",
                action: (
                  <Button size="sm" onClick={() => list.setSearch("")}>
                    Clear search
                  </Button>
                ),
              }
            : status !== "all"
              ? {
                  title:
                    status === "ACTIVE" ? "No active keys" : "No revoked keys",
                }
              : {
                  title: "No activation keys yet",
                  description:
                    "Add a user: their key is made with their account, to share by QR or WhatsApp.",
                  action: (
                    <Link
                      href="/users?add=1"
                      className={buttonVariants({
                        variant: "primary",
                        size: "sm",
                      })}
                    >
                      <Plus /> Add user
                    </Link>
                  ),
                }
        }
        pagination={list.pagination(query.data?.total ?? 0)}
      >
        <Table>
          <THead>
            <tr>
              <TH>Key</TH>
              <TH>For</TH>
              <TH className="hidden md:table-cell">User</TH>
              <TH className="hidden md:table-cell">Phone</TH>
              <TH align="right">Installs</TH>
              <TH className="hidden lg:table-cell">Last check-in</TH>
              <TH>Status</TH>
              <TH className="hidden lg:table-cell">Made</TH>
              <TH className="w-12" align="right">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <tbody>
            {rows.map((k) => (
              <TR key={k.id}>
                <TD>
                  <Link
                    href={`/keys/${k.id}`}
                    className="font-mono text-sm font-medium text-fg hover:text-primary hover:underline"
                  >
                    {k.shortName}
                  </Link>
                </TD>
                <TD className="max-w-64">
                  <span className="block truncate">{displayText(k.label)}</span>
                </TD>
                <TD className="hidden max-w-52 md:table-cell">
                  {k.user ? (
                    <RecordLink
                      href={`/users/${k.user.id}`}
                      className="block truncate"
                    >
                      {displayText(k.user.name)}
                    </RecordLink>
                  ) : (
                    <span className="text-fg-muted">No user</span>
                  )}
                </TD>
                <TD className="hidden whitespace-nowrap text-fg-muted md:table-cell">
                  {formatPhone(k.phone)}
                </TD>
                <TD align="right">
                  <span className="inline-flex items-center gap-2">
                    <RestaurantsBadge count={k.activeRestaurants} />
                    <span className="tabular text-sm text-fg-muted">
                      {k.installCount}
                    </span>
                  </span>
                </TD>
                <TD className="hidden whitespace-nowrap text-fg-muted lg:table-cell">
                  {relativeTime(k.lastCheckInAt)}
                </TD>
                <TD>
                  <KeyStatusBadge status={k.status} />
                </TD>
                <TD className="hidden whitespace-nowrap text-fg-muted lg:table-cell">
                  {formatDate(k.createdAt)}
                </TD>
                <TD align="right">
                  <RowMenu label={`Actions for ${k.shortName}`}>
                    <RowMenuItem onSelect={() => router.push(`/keys/${k.id}`)}>
                      <ExternalLink className="size-4" /> Open
                    </RowMenuItem>
                    {k.status === "ACTIVE" ? (
                      <>
                        <RowMenuSeparator />
                        <RowMenuItem danger onSelect={() => setRevoking(k)}>
                          <Ban className="size-4" /> Revoke
                        </RowMenuItem>
                      </>
                    ) : null}
                  </RowMenu>
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      </ListPage>

      <RevokeKeyDialog target={revoking} onClose={() => setRevoking(null)} />
    </>
  );
}
