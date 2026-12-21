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
  KeyRound,
  LogOut,
  MonitorSmartphone,
  Pencil,
  RotateCcw,
  Smartphone,
  Trash2,
  UserCog,
} from "lucide-react";
import { KeyShareCard } from "@/components/keys/key-share-card";
import { KeyStatusBadge } from "@/components/status/badges";
import { Textarea } from "@/components/ui/input";
import { ActivityList } from "@/components/admin/activity-list";
import { BusinessStatusBadge } from "@/components/business/cells";
import { DetailPage, Facts, SectionCard } from "@/components/frame/detail-page";
import { MetricBand, MetricCard } from "@/components/frame/metric-card";
import { RecordLink } from "@/components/shell/record-link";
import { useShell } from "@/components/shell/shell-context";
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
import type { BusinessStatus, KeyDetail, UserDetail } from "@/lib/api/types";
import {
  deviceText,
  displayText,
  formatCount,
  formatDate,
  formatDateTime,
  relativeTime,
} from "@/lib/format";
import {
  useRenameUser,
  useReplaceKey,
  useSetBilling,
  useSetUserEmail,
  useUser,
  useUserStatus,
} from "@/lib/hooks/business-management";
import { formErrors } from "@/lib/describe-error";
import { periodLabel, paymentAmount } from "@/lib/payments";
import { AccountPlan } from "@/components/subscriptions/account-plan";
import { EventTable } from "@/components/subscriptions/event-table";
import { Pagination } from "@/components/frame/pagination";
import { useEvents } from "@/lib/hooks/events";
import { useListState } from "@/lib/hooks/list-state";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "key", label: "Activation key" },
  { id: "plan", label: "Subscription" },
  { id: "businesses", label: "Businesses" },
  { id: "phones", label: "Phones" },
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
  const wanted = useSearchParams().get("tab");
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

  return (
    <DetailPage
      title={u ? displayText(u.name) : "User"}
      subtitle={u ? displayText(u.email) : undefined}
      query={query}
      loadingLabel="Loading the user…"
      tabs={{
        label: "User",
        links: TABS.filter((t) => t.id !== "events" || mayEvents).map((t) => ({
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
          {tab === "key" ? <AccountKey user={u} /> : null}
          {tab === "plan" ? mayPlans ? <AccountPlan userId={u.id} /> : <Subscription user={u} /> : null}
          {tab === "events" && mayEvents ? <UserEvents userId={u.id} /> : null}
          {tab === "businesses" ? <Businesses user={u} /> : null}
          {tab === "phones" ? (
            <>
              <AppStores user={u} />
              <Phones user={u} />
            </>
          ) : null}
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
          label="App installs"
          value={formatCount(u.installs)}
          hint="Phones verified as this person"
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
            { label: "Signs in with", value: signInText(u.signsInWith) },
            {
              label: "Account",
              value:
                u.origin === "EATINSTA"
                  ? "Added by Eatinsta"
                  : "Signed up with Google",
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

/** O3 §6.6: the account's key, to share again, and Replace key when it leaked or was lost. */
function AccountKey({ user: u }: { user: UserDetail }) {
  const [replacing, setReplacing] = React.useState(false);
  const key = u.key;
  if (!key) {
    return (
      <SectionCard title="Activation key">
        <EmptyState
          title="No key"
          description="Accounts get their key when they are added, or on their first Google start in the app."
        />
      </SectionCard>
    );
  }
  return (
    <>
      <SectionCard
        title="Activation key"
        actions={
          u.status === "DELETED" ? null : (
            <Button onClick={() => setReplacing(true)}>
              <KeyRound /> Replace key
            </Button>
          )
        }
      >
        <Facts
          rows={[
            {
              label: "Key",
              value: <span className="font-mono">{key.shortName}</span>,
            },
            { label: "Status", value: <KeyStatusBadge status={key.status} /> },
            { label: "Installs", value: formatCount(key.installCount) },
            { label: "Made", value: formatDateTime(key.createdAt) },
          ]}
        />
      </SectionCard>
      {key.token ? (
        <KeyShareCard keyDetail={key as KeyDetail} />
      ) : (
        <SectionCard title="Share">
          <EmptyState
            title="Key text is hidden"
            description="Your admin role does not include Activation keys."
          />
        </SectionCard>
      )}
      {replacing ? (
        <ReplaceKeyDialog user={u} onClose={() => setReplacing(false)} />
      ) : null}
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
          description="Sign-ins, plans opened, checkouts and payments show here."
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

const PLAN_STATUS: Record<
  UserDetail["subscription"]["status"],
  { label: string; tone: "success" | "warning" | "neutral" | "info" }
> = {
  ACTIVE: { label: "Active", tone: "success" },
  EXPIRED: { label: "Expired", tone: "warning" },
  NONE: { label: "No plan", tone: "neutral" },
  MANUAL: { label: "Manual billing", tone: "info" },
};

const PAYMENT_STATUS: Record<
  string,
  { label: string; tone: "success" | "warning" | "neutral" }
> = {
  PAID: { label: "Paid", tone: "success" },
  CREATED: { label: "Not completed", tone: "neutral" },
  FAILED: { label: "Failed", tone: "warning" },
  REFUNDED: { label: "Refunded", tone: "warning" },
};

function Subscription({ user: u }: { user: UserDetail }) {
  const s = u.subscription;
  const state = PLAN_STATUS[s.status];
  return (
    <>
      <SectionCard title="Subscription">
        <Facts
          rows={[
            {
              label: "Status",
              value: <Badge tone={state.tone}>{state.label}</Badge>,
            },
            { label: "Plan", value: displayText(s.planName) },
            {
              label: "Paid until",
              value: s.endsAt ? formatDate(s.endsAt) : "—",
            },
          ]}
        />
      </SectionCard>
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
                      <Badge tone={st.tone}>{st.label}</Badge>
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

function ReplaceKeyDialog({
  user,
  onClose,
}: {
  user: UserDetail;
  onClose: () => void;
}) {
  const replace = useReplaceKey();
  const [reason, setReason] = React.useState("");
  const [error, setError] = React.useState<string | undefined>();
  const ready = reason.trim().length >= 3;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        eyebrow={displayText(user.name)}
        title="Replace key"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready) return;
            replace.mutate(
              { id: user.id, reason: reason.trim() },
              {
                onSuccess: onClose,
                onError: (err) =>
                  setError(
                    formErrors(err, "Could not replace the key.").fields
                      .reason ??
                      formErrors(err, "Could not replace the key.").message,
                  ),
              },
            );
          }}
        >
          <p className="mb-4 text-sm text-fg-muted">
            {`The key ${user.key?.shortName ?? ""} stops working on every phone. Share the new key with them; on a phone that continues with Google it arrives by itself.`}
          </p>
          <Field
            label="Why"
            htmlFor="replace-reason"
            required
            error={error}
            hint="A few words a colleague can read later."
          >
            <Textarea
              id="replace-reason"
              autoFocus
              value={reason}
              maxLength={500}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              type="button"
              onClick={onClose}
              disabled={replace.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              disabled={!ready}
              loading={replace.isPending}
            >
              Replace key
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const MEMBERSHIP: Record<
  string,
  { label: string; tone: "success" | "warning" | "neutral" }
> = {
  ACTIVE: { label: "Active", tone: "success" },
  SUSPENDED: { label: "Blocked here", tone: "warning" },
  LEFT: { label: "Removed", tone: "neutral" },
};

function Businesses({ user: u }: { user: UserDetail }) {
  return (
    <SectionCard title="Businesses" flush>
      {u.memberships.length === 0 ? (
        <EmptyState
          title="No businesses"
          description="This account is a member of no business."
        />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Business</TH>
              <TH>Role</TH>
              <TH>Membership</TH>
              <TH>Business status</TH>
              <TH>Joined</TH>
            </tr>
          </THead>
          <tbody>
            {u.memberships.map((m) => {
              const state = MEMBERSHIP[m.status] ?? {
                label: m.status,
                tone: "neutral" as const,
              };
              return (
                <TR key={m.tenantId}>
                  <TD>
                    <RecordLink
                      href={`/businesses/${m.tenantId}`}
                      className="font-semibold"
                    >
                      {displayText(m.tenantName)}
                    </RecordLink>
                  </TD>
                  <TD>
                    {m.roles.map((r) => displayText(r)).join(", ") || "—"}
                  </TD>
                  <TD>
                    <Badge tone={state.tone}>{state.label}</Badge>
                  </TD>
                  <TD>
                    <BusinessStatusBadge
                      status={m.tenantStatus as BusinessStatus}
                    />
                  </TD>
                  <TD className="whitespace-nowrap text-[12px] text-fg-muted">
                    {formatDate(m.joinedAt)}
                  </TD>
                </TR>
              );
            })}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}

function Phones({ user: u }: { user: UserDetail }) {
  return (
    <SectionCard title="Phones" flush>
      {u.installList.length === 0 ? (
        <EmptyState
          title="No phones"
          description="A phone appears here once its owner verifies as this person."
        />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Store</TH>
              <TH>Phone</TH>
              <TH>Version</TH>
              <TH>Last check-in</TH>
            </tr>
          </THead>
          <tbody>
            {u.installList.map((i) => (
              <TR key={i.id}>
                <TD>
                  <RecordLink
                    href={`/installs/${i.id}`}
                    className="font-semibold"
                  >
                    {i.storeName
                      ? displayText(i.storeName)
                      : `Install ${i.id.slice(0, 8)}`}
                  </RecordLink>
                </TD>
                <TD>{displayText(i.deviceModel)}</TD>
                <TD className="tabular text-fg-muted">
                  {displayText(i.appVersion)}
                </TD>
                <TD className="whitespace-nowrap text-[12px] text-fg-muted">
                  {relativeTime(i.lastCheckInAt)}
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}

/** The stores this person owns in the app (2026-12-17); shown under Phones. */
function AppStores({ user: u }: { user: UserDetail }) {
  const stores = u.appStores ?? [];
  if (stores.length === 0) return null;
  return (
    <SectionCard title="Registered stores" flush>
      <Table>
        <THead>
          <tr>
            <TH>Store</TH>
            <TH>Business Key</TH>
            <TH>Owner PIN</TH>
            <TH>Cloud backup</TH>
          </tr>
        </THead>
        <tbody>
          {stores.map((b) => (
            <TR key={b.id}>
              <TD>
                <RecordLink href={`/app-businesses/${b.id}`} className="font-semibold">
                  {displayText(b.name)}
                </RecordLink>
                {b.city ? <div className="text-xs text-fg-muted">{displayText(b.city)}</div> : null}
              </TD>
              <TD className="font-mono text-xs">{b.businessKey}</TD>
              <TD>{b.ownerPinSet ? 'Set' : 'Not set'}</TD>
              <TD className="whitespace-nowrap text-[12px] text-fg-muted">
                {b.lastBackupAt ? relativeTime(b.lastBackupAt) : 'None'}
              </TD>
            </TR>
          ))}
        </tbody>
      </Table>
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
