// EATINSTA_O3 W1 and W3: plans, the new-store payment switch, payments, and the user page's key,
// email and billing.

import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { pickOption, renderWithProviders } from "./utils";
import PaymentsPage from "@/app/(app)/payments/page";
import PlansPage from "@/app/(app)/plans/page";
import UserPage from "@/app/(app)/users/[id]/page";
import vectors from "./fixtures/activation-key-vectors.json";

let search = new URLSearchParams();
let params: { id: string } = { id: "u1" };
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/plans",
  useSearchParams: () => search,
  useParams: () => params,
}));

const ok = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: { "content-type": "application/json" },
  });

interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  body: Record<string, unknown> | undefined;
}
let calls: Call[];
let answer: (c: Call) => Response;

beforeEach(() => {
  window.sessionStorage.clear();
  window.sessionStorage.setItem("eia.accessToken", "access-1");
  calls = [];
  search = new URLSearchParams();
  params = { id: "u1" };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const u = new URL(url);
      const call = {
        method: init.method ?? "GET",
        path: u.pathname,
        query: u.searchParams,
        body: init.body
          ? (JSON.parse(String(init.body)) as Record<string, unknown>)
          : undefined,
      };
      calls.push(call);
      return answer(call);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const MODE = {
  storePaymentMode: "OFF",
  paymentsAvailable: true,
  activePlans: 1,
};
const plan = (over: object = {}) => ({
  id: "p1",
  name: "Pro",
  tagline: "For busy stores",
  features: ["Unlimited bills"],
  monthlyPriceMinor: 49_900,
  yearlyPriceMinor: null,
  popular: true,
  sortOrder: 0,
  archivedAt: null,
  ...over,
});

describe("plans", () => {
  it("a plan needs a price above zero; rupees go to the server in paise", async () => {
    const user = userEvent.setup();
    answer = (c) =>
      c.path === "/v1/platform/payment-mode"
        ? ok(MODE)
        : c.method === "POST"
          ? ok(plan({ id: "p2", name: "Lite" }), 201)
          : ok([plan()]);
    renderWithProviders(<PlansPage />);
    expect(await screen.findByText("Pro")).toBeInTheDocument();
    expect(screen.getByText("₹499.00")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add plan" }));
    const dialog = await screen.findByRole("dialog", { name: "Add plan" });
    const save = within(dialog).getByRole("button", { name: "Add plan" });
    await user.type(within(dialog).getByLabelText(/^Name/), "Lite");
    expect(save).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/^Monthly price/), "0");
    expect(
      within(dialog).getByText(
        "Set a lifetime, monthly or yearly price above zero.",
      ),
    ).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText(/^Monthly price/));
    await user.type(within(dialog).getByLabelText(/^Yearly price/), "2,399.50");
    await user.type(
      within(dialog).getByLabelText(/^Features/),
      "Billing{enter}  {enter}KOT",
    );
    await user.click(save);

    await waitFor(() =>
      expect(calls.some((c) => c.method === "POST")).toBe(true),
    );
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({
      name: "Lite",
      tagline: null,
      monthlyPriceMinor: null,
      yearlyPriceMinor: 239_950,
      lifetimePriceMinor: null,
      mrpMinor: null,
      appleProductId: null,
      googleProductId: null,
      features: ["Billing", "KOT"],
      popular: false,
      // Blank AI limits use the AI settings' defaults.
      aiDailyQuestions: null,
      aiMonthlyQuestions: null,
    });
  });

  it("a lifetime plan sold in the stores goes to the server with its MRP and product ids", async () => {
    const user = userEvent.setup();
    answer = (c) =>
      c.path === "/v1/platform/payment-mode"
        ? ok(MODE)
        : c.method === "POST"
          ? ok(plan({ id: "p3", name: "POS IQ" }), 201)
          : ok([plan()]);
    renderWithProviders(<PlansPage />);
    await screen.findByText("Pro");
    await user.click(screen.getByRole("button", { name: "Add plan" }));
    const dialog = await screen.findByRole("dialog", { name: "Add plan" });
    const save = within(dialog).getByRole("button", { name: "Add plan" });
    await user.type(within(dialog).getByLabelText(/^Name/), "POS IQ");
    await user.type(
      within(dialog).getByLabelText(/^App Store product id/),
      "com.eatinsta.posiq.lifetime",
    );
    // A store product with no lifetime price is refused before it is sent.
    expect(save).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/^Lifetime price/), "5898");
    await user.type(within(dialog).getByLabelText(/^MRP/), "10,999");
    await user.type(
      within(dialog).getByLabelText(/^Google Play product id/),
      "posiq_lifetime",
    );
    await user.click(save);
    await waitFor(() =>
      expect(calls.some((c) => c.method === "POST")).toBe(true),
    );
    expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({
      monthlyPriceMinor: null,
      yearlyPriceMinor: null,
      lifetimePriceMinor: 589_800,
      mrpMinor: 1_099_900,
      appleProductId: "com.eatinsta.posiq.lifetime",
      googleProductId: "posiq_lifetime",
    });
  });

  it("the new-store payment switch goes to the server", async () => {
    const user = userEvent.setup();
    answer = (c) =>
      c.path === "/v1/platform/payment-mode"
        ? ok(
            c.method === "PUT"
              ? { ...MODE, storePaymentMode: "OPTIONAL" }
              : MODE,
          )
        : ok([plan()]);
    renderWithProviders(<PlansPage />);
    await screen.findByText("Pro");
    await pickOption(
      user,
      screen
        .getAllByRole("combobox")
        .find((b) => b.id === "store-payment-mode")!,
      "New store payment: Optional",
    );
    await waitFor(() =>
      expect(calls.find((c) => c.method === "PUT")?.body).toEqual({
        storePaymentMode: "OPTIONAL",
      }),
    );
  });

  it("locked pages: a dropdown per page; Save sends the pages locked until paid", async () => {
    const user = userEvent.setup();
    const PAGES = {
      pages: [
        { key: "REPORTS", label: "Reports (and every report)", locked: true },
        { key: "EARNINGS", label: "Earnings", locked: true },
        { key: "PURCHASE_ORDERS", label: "Purchase orders", locked: false },
      ],
    };
    answer = (c) =>
      c.path === "/v1/platform/payment-mode"
        ? ok(MODE)
        : c.path === "/v1/platform/page-locks"
          ? ok(PAGES)
          : ok([plan()]);
    renderWithProviders(<PlansPage />);
    await screen.findByText("Pro");
    await user.click(screen.getByRole("button", { name: "Locked pages" }));
    const dialog = await screen.findByRole("dialog", { name: "Locked pages" });
    await within(dialog).findByText("Purchase orders");
    const box = (id: string) =>
      within(dialog).getAllByRole("combobox").find((b) => b.id === id)!;
    await pickOption(user, box("lock-PURCHASE_ORDERS"), "Locked until paid");
    await pickOption(user, box("lock-EARNINGS"), "Open to everyone");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(
        calls.find((c) => c.method === "PUT" && c.path === "/v1/platform/page-locks")?.body,
      ).toEqual({ locked: ["REPORTS", "PURCHASE_ORDERS"] }),
    );
  });
});

const TOTALS = {
  from: "2026-11-19T00:00:00.000Z",
  to: "2026-12-19T00:00:00.000Z",
  paid: { count: 3, grossMinor: 1_769_400 },
  refunded: { count: 1, amountMinor: 589_800 },
  unfinished: 2,
  byProvider: [],
  byPlan: [],
  now: { cloud: 4, lifetime: 2, expiringIn7Days: 1 },
};

describe("payments", () => {
  it("shows the last 30 days' totals over the list, and filters by how it was paid", async () => {
    const user = userEvent.setup();
    answer = (c) => (c.path.endsWith("/totals") ? ok(TOTALS) : ok({ items: [], total: 0, page: 1, limit: 50 }));
    renderWithProviders(<PaymentsPage />);
    expect(await screen.findByText("₹17,694")).toBeInTheDocument();
    expect(screen.getByText("4 cloud · 2 one-time · 1 end within 7 days")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Filters/ }));
    await user.click(screen.getByRole("tab", { name: "Given by Eatinsta" }));
    await waitFor(() => expect(calls.at(-1)!.query.get("provider")).toBe("MANUAL"));
  });

  it("search and the status filter go to the server", async () => {
    const user = userEvent.setup();
    answer = (c) => (c.path.endsWith("/totals") ? ok(TOTALS) : ok({ items: [], total: 0, page: 1, limit: 50 }));
    renderWithProviders(<PaymentsPage />);
    expect(await screen.findByText("No payments yet")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Filters/ }));
    await user.click(screen.getByRole("tab", { name: "Paid" }));
    await waitFor(() => expect(calls.at(-1)!.query.get("status")).toBe("PAID"));
  });

  it("a Razorpay sale from Google Play's choice screen shows whether Play was told of it", async () => {
    const row = (id: string, over: object) => ({
      id,
      planName: "EatInsta POS IQ",
      period: "LIFETIME",
      amountMinor: 589800,
      currency: "INR",
      status: "PAID",
      provider: "RAZORPAY",
      razorpayOrderId: `order_${id}`,
      storeTransactionId: null,
      razorpayPaymentId: `pay_${id}`,
      paidAt: "2026-12-10T08:00:00.000Z",
      refundedAt: null,
      createdAt: "2026-12-10T08:00:00.000Z",
      user: { id: "u1", name: "Asha Rao", email: "asha@example.com" },
      ...over,
    });
    answer = (c) =>
      c.path.endsWith("/totals") ? ok(TOTALS) : ok({
        items: [
          row("a", {
            playReport: { reportedAt: "2026-12-10T08:01:00.000Z", error: null, refundReportedMinor: null },
          }),
          row("b", {
            playReport: { reportedAt: null, error: "Google Play refused the report: bad token", refundReportedMinor: null },
          }),
          row("c", { playReport: null }),
        ],
        total: 3,
        page: 1,
        limit: 50,
      });
    renderWithProviders(<PaymentsPage />);
    expect(await screen.findByText("Reported to Google Play")).toBeInTheDocument();
    expect(screen.getByText("Google Play report failed")).toBeInTheDocument();
    expect(screen.queryByText("Not yet reported to Google Play")).not.toBeInTheDocument();
  });
});

const TOKEN = vectors.valid[0]!.text;
const key = (over: object = {}) => ({
  id: "k1",
  shortName: "EIK-008J",
  label: "Asha",
  phone: null,
  note: null,
  status: "ACTIVE",
  origin: "ADMIN",
  issuedAt: "2026-12-06T08:00:00.000Z",
  revokedAt: null,
  revokedReason: null,
  createdAt: "2026-12-06T08:00:00.000Z",
  installCount: 0,
  activeRestaurants: 0,
  lastCheckInAt: null,
  user: null,
  ...over,
});
const account = (over: object = {}) => ({
  id: "u1",
  name: "Asha Rao",
  email: "asha@example.com",
  status: "ACTIVE",
  statusReason: null,
  statusChangedAt: null,
  statusChangedBy: null,
  isAdmin: false,
  signsInWith: [],
  businesses: [],
  installs: 0,
  lastLoginAt: null,
  createdAt: "2026-12-06T08:00:00.000Z",
  origin: "EATINSTA",
  billing: "MANUAL",
  claimed: false,
  keyShortName: "EIK-008J",
  memberships: [],
  installList: [],
  sessions: [],
  activity: [],
  key: key({ token: TOKEN }),
  subscription: { planName: null, endsAt: null, status: "MANUAL" },
  payments: [],
  ...over,
});

describe("the user page's account, key and billing", () => {
  it("an account nobody has signed in to can have its email corrected; a claimed one cannot", async () => {
    const user = userEvent.setup();
    answer = (c) =>
      ok(
        c.method === "PATCH"
          ? account({ email: "asha.rao@example.com" })
          : account(),
      );
    const { unmount } = renderWithProviders(<UserPage />);
    expect(await screen.findByText("Not signed in yet")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit email" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit email" });
    const field = within(dialog).getByLabelText(/^Google email/);
    await user.clear(field);
    await user.type(field, "asha.rao@example.com");
    await user.click(
      within(dialog).getByRole("button", { name: "Save email" }),
    );
    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({
        email: "asha.rao@example.com",
      }),
    );
    unmount();

    answer = () => ok(account({ claimed: true, signsInWith: ["GOOGLE"] }));
    renderWithProviders(<UserPage />);
    expect(await screen.findByText("Added by Eatinsta")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit email" })).toBeNull();
  });

  it("the billing switch asks first, then sends the change", async () => {
    const user = userEvent.setup();
    answer = (c) =>
      ok(c.method === "PATCH" ? account({ billing: "IN_APP" }) : account());
    renderWithProviders(<UserPage />);
    await user.click(
      await screen.findByRole("button", { name: "Switch to in-app" }),
    );
    const confirm = await screen.findByRole("dialog");
    await user.click(
      within(confirm).getByRole("button", { name: "Switch to in-app" }),
    );
    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({
        billing: "IN_APP",
      }),
    );
  });

  it("the key tab shares the key, and replaces it only with a reason", async () => {
    const user = userEvent.setup();
    search = new URLSearchParams("tab=key");
    answer = () => ok(account());
    renderWithProviders(<UserPage />);
    expect(
      await screen.findByRole("img", { name: /QR code/ }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Replace key" }));
    const dialog = await screen.findByRole("dialog", { name: "Replace key" });
    const replace = within(dialog).getByRole("button", { name: "Replace key" });
    expect(replace).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/^Why/), "shared by mistake");
    await user.click(replace);
    await waitFor(() =>
      expect(calls.find((c) => c.method === "POST")).toMatchObject({
        path: "/v1/platform/users/u1/key/replace",
        body: { reason: "shared by mistake" },
      }),
    );
  });

  it("without the keys permission the key text is hidden", async () => {
    search = new URLSearchParams("tab=key");
    answer = () => ok(account({ key: key() }));
    renderWithProviders(<UserPage />);
    expect(await screen.findByText("Key text is hidden")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /QR code/ })).toBeNull();
  });
});
