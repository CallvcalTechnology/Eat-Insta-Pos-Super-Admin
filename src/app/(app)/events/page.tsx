"use client";

// User activity (pos-backend events.service.ts, D62): what owners did around sign-up and payments,
// from the server, from the app and from our admins, newest first. Of the app only a failed payment is
// recorded now (D82), so nothing here counts taps. Over the list, the last 30 days' path to a payment:
// how many people started paying, and how many paid.

import * as React from "react";
import { ListPage } from "@/components/frame/list-page";
import { EventTable } from "@/components/subscriptions/event-table";
import { SectionCard } from "@/components/frame/detail-page";
import type { EventCategory, EventSource } from "@/lib/api/types";
import { formatCount } from "@/lib/format";
import { useEventNames, useEventSummary, useEvents } from "@/lib/hooks/events";
import { useListState } from "@/lib/hooks/list-state";

function Funnel() {
  const summary = useEventSummary({});
  const steps = summary.data?.funnel ?? [];
  if (steps.length === 0) return null;
  const top = Math.max(1, ...steps.map((s) => s.people));
  return (
    <SectionCard title="Path to a payment, last 30 days">
      {/* As many columns as the server has steps. */}
      <ol className="grid gap-2 sm:auto-cols-fr sm:grid-flow-col">
        {steps.map((s, i) => {
          const before = i > 0 ? steps[i - 1]!.people : null;
          return (
            <li key={s.step} className="rounded-[10px] border border-border p-3">
              <div className="text-[12px] text-fg-muted">{s.label}</div>
              <div className="tabular text-xl font-semibold">{formatCount(s.people)}</div>
              <div className="mt-2 h-1.5 rounded-full bg-surface-sunken">
                <div className="h-1.5 rounded-full bg-primary" style={{ width: `${(s.people / top) * 100}%` }} />
              </div>
              {/* A purchase in an app store counts as paid without a start, so there may be more of them. */}
              {before && s.people <= before ? (
                <div className="mt-1 text-[11px] text-fg-subtle">{Math.round((s.people / before) * 100)}% of the step before</div>
              ) : null}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-[12px] text-fg-muted">
        People: accounts, or phones not verified as an account yet. A purchase in the App Store or Google Play shows under Paid only.
      </p>
    </SectionCard>
  );
}

export default function EventsPage() {
  const list = useListState();
  const [category, setCategory] = React.useState<"all" | EventCategory>("all");
  const [source, setSource] = React.useState<"all" | EventSource>("all");
  const [name, setName] = React.useState("all");
  const names = useEventNames();
  const query = useEvents({
    q: list.q,
    category: category === "all" ? undefined : category,
    source: source === "all" ? undefined : source,
    name: name === "all" ? undefined : name,
    page: list.page,
    limit: list.limit,
  });
  const rows = query.data?.items ?? [];

  return (
    <ListPage
      title="User activity"
      subtitle="Sign-ups, checkouts, payments and refunds"
      band={<Funnel />}
      search={{ value: list.search, onChange: list.setSearch, placeholder: "Search owner name or email…", label: "Search events" }}
      filters={[
        {
          label: "Event",
          value: name,
          none: "all",
          onChange: list.refilter(setName),
          options: [{ value: "all", label: "All" }, ...(names.data ?? []).map((n) => ({ value: n.name, label: n.label }))],
        },
        {
          label: "Kind",
          value: category,
          none: "all",
          onChange: list.refilter(setCategory),
          options: [
            { value: "all", label: "All" },
            { value: "account", label: "Account" },
            { value: "subscription", label: "Subscription" },
            { value: "payment", label: "Payment" },
            { value: "app", label: "In the app" },
            { value: "admin", label: "By an admin" },
          ],
        },
        {
          label: "From",
          value: source,
          none: "all",
          onChange: list.refilter(setSource),
          options: [
            { value: "all", label: "All" },
            { value: "SERVER", label: "Server" },
            { value: "APP", label: "App" },
            { value: "ADMIN", label: "Admin" },
          ],
        },
      ]}
      query={query}
      isEmpty={rows.length === 0}
      empty={
        list.q || category !== "all" || source !== "all" || name !== "all"
          ? { title: "No events match" }
          : { title: "No events yet", description: "Events show here as owners sign up and pay." }
      }
      pagination={list.pagination(query.data?.total ?? 0)}
    >
      <EventTable items={rows} />
    </ListPage>
  );
}
