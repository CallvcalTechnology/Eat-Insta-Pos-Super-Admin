"use client";

// One account (Callvcal's UserDetailPage). How a person signs in (their Google account) is shown and
// never edited: changing one would hand the account to somebody else.

import * as React from "react";
import { GeoCredit, IpPlaceText } from "@/components/geo/ip-place";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  Ban,
  Building2,
  LogOut,
  MonitorSmartphone,
  Pencil,
  RotateCcw,
  Smartphone,
  Trash2,
  UserCog,
} from "lucide-react";
import { ActivityList } from "@/components/admin/activity-list";
import { DeviceCell } from "@/components/installs/device";
import { DetailPage, Facts, SectionCard } from "@/components/frame/detail-page";
import { MetricBand, MetricCard } from "@/components/frame/metric-card";
import { RecordLink } from "@/components/shell/record-link";
import { useShell } from "@/components/shell/shell-context";
import { PlanFacts } from "@/components/subscriptions/plan-text";
import { AccountWallet } from "@/components/ai/account-wallet";
import { BusinessesTab } from "@/components/users/businesses-tab";
import { AccountStatusBadge, signInText } from "@/components/users/cells";
import {
  UserStatusDialog,
  type UserDialog,
} from "@/components/users/status-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { EmptyState, LoadingState } from "@/components/ui/states";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import type { UserDetail } from "@/lib/api/types";
import { businessName } from "@/lib/business";
import {
  deviceText,
  displayText,
  formatCount,
  formatDateTime,
  formatPhone,
  relativeTime,
} from "@/lib/format";
import {
  useRenameUser,
  useSetBilling,
  useSetUserEmail,
  useUser,
  useUserStatus,
} from "@/lib/hooks/business-management";
import { formErrors } from "@/lib/describe-error";
import { periodLabel, paymentAmount } from "@/lib/payments";
import { AccountPlan } from "@/components/subscriptions/account-plan";
import { EventTable } from "@/components/subscriptions/event-table";
import { TestPaymentBadge } from "@/components/subscriptions/cells";
import { Pagination } from "@/components/frame/pagination";
import { useEvents } from "@/lib/hooks/events";
import { useListState } from "@/lib/hooks/list-state";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "businesses", label: "Businesses" },
  { id: "plan", label: "Subscription" },
  { id: "wallet", label: "AI wallet" },
  { id: "devices", label: "Devices" },
  { id: "sessions", label: "Sessions" },
  { id: "events", label: "In the app" },
  { id: "activity", label: "Activity" },
] as const;

export default function UserPage() {
  return (
    <React.Suspense fallback={<LoadingState label="Loading the user…" />}>
      <UserView />
    </React.Suspense>
  );
}

function UserView() {
  const { id } = useParams<{ id: string }>();
  const asked = useSearchParams().get("tab");
  // Keys are per business now (pos-backend D81): an old link to the key opens the businesses.
  const wanted = asked === "key" ? "businesses" : asked;
  const tab = TABS.find((t) => t.id === wanted)?.id ?? "overview";
  const query = useUser(id);
  const u = query.data;
  const change = useUserStatus();
  const [dialog, setDialog] = React.useState<UserDialog | null>(null);
  const [renaming, setRenaming] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const permissions = useShell()?.me.permissions ?? [];
  const mayTeam = permissions.includes("team");
  const mayPlans = permissions.includes("subscriptions");
  const mayEvents = permissions.includes("events");
  const mayAi = permissions.includes("ai");

  return (
    <DetailPage
      title={u ? displayText(u.name) : "User"}
      subtitle={u ? displayText(u.email) : undefined}
      query={query}
      loadingLabel="Loading the user…"
      tabs={{
        label: "User",
        links: TABS.filter((t) => (t.id !== "events" || mayEvents) && (t.id !== "wallet" || mayAi)).map((t) => ({
          href:
            t.id === "overview" ? `/users/${id}` : `/users/${id}?tab=${t.id}`,
          label: t.label,
          active: t.id === tab,
        })),
      }}
      actions={
        !u ? null : u.isAdmin ? (
          mayTeam ? (
            <Link href="/admin-users" className={buttonVariants()}>
              <UserCog /> Manage in Admin User
            </Link>
          ) : null
        ) : u.status === "DELETED" ? (
          <Button
            variant="primary"
            loading={change.isPending}
            onClick={() => change.mutate({ id, change: "RESTORE" })}
          >
            <RotateCcw /> Restore user
          </Button>
        ) : (
          <>
            <Button onClick={() => setRenaming(true)}>
              <Pencil /> Edit name
            </Button>
            {u.status === "ACTIVE" ? (
              <>
                <Button onClick={() => setSigningOut(true)}>
                  <LogOut /> Sign out everywhere
                </Button>
                <Button onClick={() => setDialog({ change: "BLOCK", user: u })}>
                  <Ban /> Block
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                loading={change.isPending}
                onClick={() => change.mutate({ id, change: "UNBLOCK" })}
              >
                <RotateCcw /> Unblock
              </Button>
            )}
            <Button
              variant="danger"
              onClick={() => setDialog({ change: "DELETE", user: u })}
            >
              <Trash2 /> Delete
            </Button>
          </>
        )
      }
    >
      {u ? (
        <>
          {tab === "overview" ? <Overview user={u} /> : null}
          {tab === "plan" ? mayPlans ? <AccountPlan userId={u.id} /> : <Subscription user={u} /> : null}
          {tab === "wallet" && mayAi ? <AccountWallet userId={u.id} /> : null}
          {tab === "events" && mayEvents ? <UserEvents userId={u.id} /> : null}
          {tab === "businesses" ? <BusinessesTab user={u} /> : null}
          {tab === "devices" ? <Devices user={u} /> : null}
          {tab === "sessions" ? <Sessions user={u} /> : null}
          {tab === "activity" ? (
            <ActivityList
              items={u.activity}
              empty="What admins do to this account shows here."
            />
          ) : null}
          {dialog ? (
            <UserStatusDialog dialog={dialog} onClose={() => setDialog(null)} />
          ) : null}
          {renaming ? (
            <RenameDialog user={u} onClose={() => setRenaming(false)} />
          ) : null}
          <ConfirmDialog
            open={signingOut}
            onOpenChange={setSigningOut}
            title={`Sign ${displayText(u.name)} out everywhere?`}
            description="Every web and Insights session ends. They can sign in again. The app on their phone is not affected."
            confirmLabel="Sign out everywhere"
            loading={change.isPending}
            onConfirm={() =>
              change.mutate(
                { id, change: "SIGN_OUT" },
                { onSettled: () => setSigningOut(false) },
              )
            }
          />
        </>
      ) : null}
    </DetailPage>
  );
}

function Overview({ user: u }: { user: UserDetail }) {
  const [editingEmail, setEditingEmail] = React.useState(false);
  const [switching, setSwitching] = React.useState(false);
  const billing = useSetBilling();
  const nextBilling = u.billing === "MANUAL" ? "IN_APP" : "MANUAL";
  return (
    <>
      <MetricBand columns={3}>
        <MetricCard
          icon={Building2}
          label="Businesses"
          value={formatCount(u.businesses.length)}
        />
        <MetricCard
          icon={Smartphone}
          tone="info"
          label="Devices"
          value={formatCount(u.installs)}
          hint="Verified as this person"
        />
        <MetricCard
          icon={MonitorSmartphone}
          tone="neutral"
          label="Live sessions"
          value={formatCount(u.sessions.length)}
          hint={
            u.lastLoginAt
              ? `Signed in ${relativeTime(u.lastLoginAt)}`
              : "Never signed in"
          }
        />
      </MetricBand>
      <SectionCard title="This account">
        <Facts
          rows={[
            {
              label: "Status",
              value: (
                <span className="inline-flex flex-wrap items-center gap-2">
                  <AccountStatusBadge status={u.status} />
                  {u.statusChangedAt ? (
                    <span className="text-xs text-fg-muted">
                      {formatDateTime(u.statusChangedAt)} by{" "}
                      {displayText(u.statusChangedBy)}
                      {u.statusReason
                        ? ` · ${displayText(u.statusReason)}`
                        : ""}
                    </span>
                  ) : null}
                </span>
              ),
            },
            { label: "Name", value: displayText(u.name) },
            {
              label: "Email",
              value: (
                <span className="inline-flex flex-wrap items-center gap-2">
                  {displayText(u.email)}
                  {/* O3: the address that will claim an account we added, so it may be corrected until then. */}
                  {u.origin === "EATINSTA" &&
                  !u.claimed &&
                  u.status !== "DELETED" ? (
                    <>
                      <Badge tone="warning">Not signed in yet</Badge>
                      <Button size="sm" onClick={() => setEditingEmail(true)}>
                        <Pencil /> Edit email
                      </Button>
                    </>
                  ) : null}
                </span>
              ),
            },
            {
              label: "Mobile number",
              value: formatPhone(u.phone),
              hint: u.phone ? "a contact, not a way to sign in" : undefined,
            },
            { label: "Signs in with", value: signInText(u.signsInWith) },
            {
              label: "Account",
              value:
                u.origin === "EATINSTA"
                  ? "Added by Eatinsta"
                  : "Signed up themselves",
            },
            {
              label: "Billing",
              value: (
                <span className="inline-flex flex-wrap items-center gap-2">
                  {u.billing === "MANUAL"
                    ? "Manual (collected by Eatinsta)"
                    : "In the app (Razorpay)"}
                  {u.status !== "DELETED" && !u.isAdmin ? (
                    <Button size="sm" onClick={() => setSwitching(true)}>
                      Switch to {nextBilling === "MANUAL" ? "manual" : "in-app"}
                    </Button>
                  ) : null}
                </span>
              ),
            },
            { label: "Eatinsta admin", value: u.isAdmin ? "Yes" : "No" },
            { label: "Last sign-in", value: formatDateTime(u.lastLoginAt) },
            { label: "Since", value: formatDateTime(u.createdAt) },
            {
              label: "Signed up from",
              value: <IpPlaceText place={u.signupPlace} />,
              hint: u.signupPlace ? (
                <>
                  approximate, from the IP · <GeoCredit />
                </>
              ) : u.origin === "EATINSTA" ? (
                "added by Eatinsta"
              ) : (
                "not recorded"
              ),
            },
            {
              label: "User ID",
              value: <span className="font-mono text-xs">{u.id}</span>,
            },
          ]}
        />
      </SectionCard>
      {editingEmail ? (
        <EmailDialog user={u} onClose={() => setEditingEmail(false)} />
      ) : null}
      <ConfirmDialog
        open={switching}
        onOpenChange={setSwitching}
        title={
          nextBilling === "MANUAL"
            ? "Collect this account’s subscription by hand?"
            : "Let this account pay in the app?"
        }
        description={
          nextBilling === "MANUAL"
            ? "The app stops showing them plans and payments. You collect payment yourselves."
            : "When new-store payment is Optional or Required, the app shows them plans and takes payment with Razorpay."
        }
        confirmLabel={
          nextBilling === "MANUAL" ? "Switch to manual" : "Switch to in-app"
        }
        loading={billing.isPending}
        onConfirm={() =>
          billing.mutate(
            { id: u.id, billing: nextBilling },
            { onSettled: () => setSwitching(false) },
          )
        }
      />
    </>
  );
}

/** What this person did in the app and around plans (activity events, D62). */
function UserEvents({ userId }: { userId: string }) {
  const list = useListState();
  const query = useEvents({ userId, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];
  return (
    <SectionCard title="In the app" flush>
      {query.isLoading ? (
        <LoadingState label="Loading events…" />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No events yet"
          description="Sign-ins, checkouts and payments show here."
        />
      ) : (
        <>
          <EventTable items={rows} showUser={false} />
          <Pagination {...list.pagination(query.data?.total ?? 0)} />
        </>
      )}
    </SectionCard>
  );
}

const PAYMENT_STATUS: Record<
  string,
  { label: string; tone: "success" | "warning" | "neutral" }
> = {
  PAID: { label: "Paid", tone: "success" },
  CREATED: { label: "Not completed", tone: "neutral" },
  FAILED: { label: "Failed", tone: "warning" },
  REFUNDED: { label: "Refunded", tone: "warning" },
};

/** For a role without Subscriptions: what they hold and paid, to read. */
function Subscription({ user: u }: { user: UserDetail }) {
  return (
    <>
      <PlanFacts plan={u.subscription} />
      <SectionCard title="Payments" flush>
        {u.payments.length === 0 ? (
          <EmptyState
            title="No payments"
            description="Payments made in the app show here."
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Date</TH>
                <TH>Plan</TH>
                <TH align="right">Amount</TH>
                <TH>Status</TH>
                <TH className="hidden lg:table-cell">Payment id</TH>
              </tr>
            </THead>
            <tbody>
              {u.payments.map((p) => {
                const st = PAYMENT_STATUS[p.status] ?? {
                  label: p.status,
                  tone: "neutral" as const,
                };
                return (
                  <TR key={p.id}>
                    <TD className="whitespace-nowrap text-[12px] text-fg-muted">
                      {formatDateTime(p.paidAt ?? p.createdAt)}
                    </TD>
                    <TD>
                      {displayText(p.planName)} · {periodLabel(p.period)}
                    </TD>
                    <TD align="right" className="tabular font-semibold">
                      {paymentAmount(p)}
                    </TD>
                    <TD>
                      <span className="flex flex-wrap gap-1">
                        <Badge tone={st.tone}>{st.label}</Badge>
                        {p.sandbox ? <TestPaymentBadge /> : null}
                      </span>
                    </TD>
                    <TD className="hidden font-mono text-xs text-fg-muted lg:table-cell">
                      {p.razorpayPaymentId ?? p.storeTransactionId ?? "—"}
                    </TD>
                  </TR>
                );
              })}
            </tbody>
          </Table>
        )}
      </SectionCard>
    </>
  );
}

function EmailDialog({
  user,
  onClose,
}: {
  user: UserDetail;
  onClose: () => void;
}) {
  const save = useSetUserEmail();
  const [email, setEmail] = React.useState(user.email ?? "");
  const [error, setError] = React.useState<string | undefined>();
  const ready =
    email.trim() !== "" && email.trim().toLowerCase() !== user.email;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        eyebrow={displayText(user.name)}
        title="Edit email"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready) return;
            save.mutate(
              { id: user.id, email: email.trim() },
              {
                onSuccess: onClose,
                onError: (err) =>
                  setError(
                    formErrors(err, "Could not save the email.").fields.email ??
                      formErrors(err, "Could not save the email.").message,
                  ),
              },
            );
          }}
        >
          <Field
            label="Google email"
            htmlFor="user-email"
            required
            error={error}
            hint="Possible only until they first sign in: this address claims the account."
          >
            <Input
              id="user-email"
              type="email"
              autoFocus
              value={email}
              maxLength={200}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" onClick={onClose} disabled={save.isPending}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={!ready}
              loading={save.isPending}
            >
              Save email
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Devices({ user: u }: { user: UserDetail }) {
  return (
    <SectionCard title="Devices" flush>
      {u.installList.length === 0 ? (
        <EmptyState title="No devices" description="A device appears here once its owner verifies as this person." />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Device</TH>
              <TH>Business</TH>
              <TH className="hidden md:table-cell">App version</TH>
              <TH className="hidden lg:table-cell">
                Last seen from <GeoCredit compact />
              </TH>
              <TH>Last seen</TH>
            </tr>
          </THead>
          <tbody>
            {u.installList.map((i) => (
              <TR key={i.id}>
                <TD className="max-w-64">
                  <DeviceCell device={i} />
                </TD>
                <TD className="max-w-64">
                  {i.businessId ? (
                    <RecordLink href={`/businesses/${i.businessId}`} className="block truncate">
                      {businessName({ id: i.businessId, name: i.storeName })}
                    </RecordLink>
                  ) : (
                    "—"
                  )}
                </TD>
                <TD className="hidden tabular text-fg-muted md:table-cell">{displayText(i.appVersion)}</TD>
                <TD className="hidden text-fg-muted lg:table-cell">
                  <IpPlaceText place={i.place} showIp={false} />
                </TD>
                <TD className="whitespace-nowrap text-[12px] text-fg-muted">{relativeTime(i.lastCheckInAt)}</TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}

function Sessions({ user: u }: { user: UserDetail }) {
  return (
    <SectionCard title="Sessions" flush>
      {u.sessions.length === 0 ? (
        <EmptyState
          title="Not signed in"
          description="Web and Insights sessions show here while they last."
        />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Device</TH>
              <TH>IP</TH>
              <TH>Signed in</TH>
              <TH>Ends</TH>
            </tr>
          </THead>
          <tbody>
            {u.sessions.map((s) => (
              <TR key={s.id}>
                <TD className="font-semibold" title={displayText(s.device)}>
                  {deviceText(s.device)}
                </TD>
                <TD className="font-mono text-[11.5px] text-fg-muted">
                  {s.ipAddress ?? "—"}
                </TD>
                <TD className="whitespace-nowrap text-[12px] text-fg-muted">
                  {formatDateTime(s.createdAt)}
                </TD>
                <TD className="whitespace-nowrap text-[12px] text-fg-muted">
                  {formatDateTime(s.expiresAt)}
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}

function RenameDialog({
  user,
  onClose,
}: {
  user: UserDetail;
  onClose: () => void;
}) {
  const rename = useRenameUser();
  const [name, setName] = React.useState(user.name);
  const ready = name.trim() !== "" && name.trim() !== user.name;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        eyebrow={displayText(user.name)}
        title="Edit name"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (ready)
              rename.mutate(
                { id: user.id, name: name.trim() },
                { onSuccess: onClose },
              );
          }}
        >
          <Field
            label="Name"
            htmlFor="user-name"
            required
            hint="Their email is how they sign in, and cannot be changed here."
          >
            <Input
              id="user-name"
              autoFocus
              value={name}
              maxLength={120}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" onClick={onClose} disabled={rename.isPending}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={!ready}
              loading={rename.isPending}
            >
              Save name
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
