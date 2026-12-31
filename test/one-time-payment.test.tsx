// The one-time payment and our discount coupons (pos-backend D77): Settings → One-time payment
// (created once, then edited; the payment switch, App purchase and the locked pages beside it), the
// Discount coupons page and its dialog, and giving the one-time payment by hand.

import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { pickOption, renderWithProviders } from "./utils";
import SettingsPage from "@/app/(app)/settings/page";
import DiscountCouponsPage from "@/app/(app)/discount-coupons/page";
import { AccountPlan } from "@/components/subscriptions/account-plan";
import { OneTimePaymentPanel } from "@/components/subscriptions/one-time-payment-panel";
import { AppPurchasePanel, PageLocksPanel, StorePaymentPanel } from "@/components/subscriptions/store-payment-panels";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/settings",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

const ok = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ success: true, data }), { status, headers: { "content-type": "application/json" } });
const fail = (status: number, body: object) => new Response(JSON.stringify({ success: false, ...body }), { status, headers: { "content-type": "application/json" } });

interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  body: Record<string, unknown> | undefined;
}
let calls: Call[];
let answers: Record<string, (c: Call) => Response>;
const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path === path);

const ME = (permissions: string[]) => ({
  userId: "u-me",
  name: "Asha Rao",
  email: "asha@eatinsta.test",
  grantedAt: "2026-12-01T00:00:00.000Z",
  role: { id: "r", key: "super_admin", name: "Super Admin", color: "#5b45da", isSuperAdmin: true },
  permissions,
});
const ONE_TIME = {
  id: "ot1",
  name: "One-time payment",
  mrpMinor: 1_000_000,
  priceMinor: 400_000,
  appleProductId: null,
  googleProductId: null,
  aiDailyQuestions: null,
  aiMonthlyQuestions: null,
  createdAt: "2026-12-22T06:00:00.000Z",
  updatedAt: "2026-12-22T06:00:00.000Z",
};
const MODE = { storePaymentMode: "OFF", paymentsAvailable: true, activePlans: 1, oneTimePayment: true };
const coupon = (over: object = {}) => ({
  id: "c1",
  code: "LAUNCH25",
  kind: "PERCENT",
  percentOff: 25,
  amountOffMinor: null,
  validFrom: null,
  validTo: null,
  maxUses: 100,
  note: "Launch week",
  status: "LIVE",
  uses: 3,
  revenueMinor: 900_000,
  createdAt: "2026-12-22T06:00:00.000Z",
  updatedAt: "2026-12-22T06:00:00.000Z",
  ...over,
});

beforeEach(() => {
  window.sessionStorage.clear();
  window.sessionStorage.setItem("eia.accessToken", "access-1");
  calls = [];
  answers = {
    "GET /v1/platform/me": () => ok(ME(["settings", "subscriptions"])),
    "GET /v1/platform/settings": () => ok({ sessionHours: 720, auditRetentionDays: null, apiLogRetentionDays: 7, updatedAt: "2026-12-01T10:00:00.000Z" }),
    "GET /v1/platform/one-time-payment": () => ok({ oneTimePayment: null }),
    "GET /v1/platform/payment-mode": () => ok(MODE),
    "GET /v1/platform/app-purchase": () => ok({ introVideoUrl: null, androidIndiaBilling: "PLAY_AND_RAZORPAY" }),
    "GET /v1/platform/page-locks": () =>
      ok({
        pages: [
          { key: "REPORTS", label: "Reports (and every report)", locked: true },
          { key: "EARNINGS", label: "Earnings", locked: true },
          { key: "PURCHASE_ORDERS", label: "Purchase orders", locked: false },
        ],
      }),
    "GET /v1/platform/discount-coupons": () => ok({ items: [coupon()], total: 1, page: 1, limit: 50 }),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const u = new URL(url);
      const call: Call = {
        method: init.method ?? "GET",
        path: u.pathname,
        query: u.searchParams,
        body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined,
      };
      calls.push(call);
      const reply = answers[`${call.method} ${call.path}`];
      return reply ? reply(call) : ok({});
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("Settings → One-time payment", () => {
  it("is a tab only for an admin with the subscriptions permission", async () => {
    const user = userEvent.setup();
    renderWithProviders(<SettingsPage />);
    const tab = await screen.findByRole("tab", { name: "One-time payment" });
    await user.click(tab);
    expect(await screen.findByRole("button", { name: "Create one-time payment" })).toBeInTheDocument();
    for (const title of ["One-time payment", "New store payment", "App purchase", "Locked until paid"]) {
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    }
  });

  it("an admin with payments but not settings opens Settings on the One-time payment tab alone", async () => {
    answers["GET /v1/platform/me"] = () => ok(ME(["subscriptions"]));
    renderWithProviders(<SettingsPage />);
    expect(await screen.findByRole("tab", { name: "One-time payment" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("tab", { name: "Security" })).not.toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Create one-time payment" })).toBeInTheDocument();
    expect(sent("GET", "/v1/platform/settings")).toHaveLength(0);
  });

  it("is not a tab without that permission", async () => {
    answers["GET /v1/platform/me"] = () => ok(ME(["settings"]));
    renderWithProviders(<SettingsPage />);
    expect(await screen.findByRole("tab", { name: "Email" })).toBeInTheDocument();
    await waitFor(() => expect(sent("GET", "/v1/platform/me")).toHaveLength(1));
    expect(screen.queryByRole("tab", { name: "One-time payment" })).not.toBeInTheDocument();
    expect(sent("GET", "/v1/platform/one-time-payment")).toHaveLength(0);
  });

  it("creates it once: MRP and selling price in paise, never a price above the MRP", async () => {
    let created: object | null = null;
    answers["GET /v1/platform/one-time-payment"] = () => ok({ oneTimePayment: created });
    answers["POST /v1/platform/one-time-payment"] = (c) => {
      created = { ...ONE_TIME, ...c.body };
      return ok({ oneTimePayment: created }, 201);
    };
    const user = userEvent.setup();
    renderWithProviders(<OneTimePaymentPanel />);
    const create = await screen.findByRole("button", { name: "Create one-time payment" });
    expect(screen.getByText("Not created yet. Set it once; after that you can only edit it.")).toBeInTheDocument();
    expect(screen.getByText("Enter the MRP and the selling price.")).toBeInTheDocument();

    // Sending it empty says what is missing, and sends nothing.
    await user.click(create);
    expect(await screen.findAllByText("Required")).toHaveLength(2);

    await user.type(screen.getByLabelText(/MRP/), "4000");
    await user.type(screen.getByLabelText(/Selling price/), "10,000");
    expect(screen.getByText("Must not be more than the MRP")).toBeInTheDocument();
    expect(create).toBeDisabled();

    await user.clear(screen.getByLabelText(/MRP/));
    await user.type(screen.getByLabelText(/MRP/), "₹10,000");
    await user.clear(screen.getByLabelText(/Selling price/));
    await user.type(screen.getByLabelText(/Selling price/), "3999.50");
    const preview = screen.getByTestId("one-time-preview");
    expect(within(preview).getByText("₹3,999.50")).toBeInTheDocument();
    expect(within(preview).getByText("₹10,000.00")).toBeInTheDocument();
    expect(within(preview).getByText("60% off")).toBeInTheDocument();

    await user.click(create);
    await waitFor(() =>
      expect(sent("POST", "/v1/platform/one-time-payment")[0]?.body).toEqual({
        mrpMinor: 1_000_000,
        priceMinor: 399_950,
        appleProductId: null,
        googleProductId: null,
        appleLifetimePriceMinor: null,
        googleLifetimePriceMinor: null,
        aiDailyQuestions: null,
        aiMonthlyQuestions: null,
      }),
    );
    // At once the edit form: a second click cannot create it again.
    expect(await screen.findByRole("button", { name: "Save changes" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Create one-time payment" })).not.toBeInTheDocument();
    expect(sent("POST", "/v1/platform/one-time-payment")).toHaveLength(1);
  });

  it("once it exists, the same form edits it: Save stays off until something changes, and sends PATCH", async () => {
    answers["GET /v1/platform/one-time-payment"] = () => ok({ oneTimePayment: ONE_TIME });
    answers["PATCH /v1/platform/one-time-payment"] = (c) => ok({ oneTimePayment: { ...ONE_TIME, ...c.body } });
    const user = userEvent.setup();
    renderWithProviders(<OneTimePaymentPanel />);
    const save = await screen.findByRole("button", { name: "Save changes" });
    expect(screen.queryByRole("button", { name: "Create one-time payment" })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/MRP/)).toHaveValue("10000");
    expect(screen.getByLabelText(/Selling price/)).toHaveValue("4000");
    expect(save).toBeDisabled();

    await user.clear(screen.getByLabelText(/Selling price/));
    await user.type(screen.getByLabelText(/Selling price/), "4500");
    await user.type(screen.getByLabelText("Google Play product ID"), "eatinsta_onetime");
    await user.click(save);
    await waitFor(() =>
      expect(sent("PATCH", "/v1/platform/one-time-payment")[0]?.body).toEqual({
        mrpMinor: 1_000_000,
        priceMinor: 450_000,
        appleProductId: null,
        googleProductId: "eatinsta_onetime",
        appleLifetimePriceMinor: null,
        googleLifetimePriceMinor: null,
        aiDailyQuestions: null,
        aiMonthlyQuestions: null,
      }),
    );
    expect(sent("POST", "/v1/platform/one-time-payment")).toHaveLength(0);
  });

  it("AI question limits: whole numbers, blank for the defaults", async () => {
    answers["GET /v1/platform/one-time-payment"] = () => ok({ oneTimePayment: ONE_TIME });
    answers["PATCH /v1/platform/one-time-payment"] = (c) => ok({ oneTimePayment: { ...ONE_TIME, ...c.body } });
    const user = userEvent.setup();
    renderWithProviders(<OneTimePaymentPanel />);
    await user.type(await screen.findByLabelText("AI questions a day"), "2.5");
    expect(screen.getByText("A whole number")).toBeInTheDocument();
    await user.clear(screen.getByLabelText("AI questions a day"));
    await user.type(screen.getByLabelText("AI questions a day"), "25");
    await user.type(screen.getByLabelText("AI questions a month"), "400");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(sent("PATCH", "/v1/platform/one-time-payment")[0]?.body).toMatchObject({ aiDailyQuestions: 25, aiMonthlyQuestions: 400 }));
  });

  it("warns when a store this server sells through has no product ID", async () => {
    answers["GET /v1/platform/one-time-payment"] = () => ok({ oneTimePayment: ONE_TIME });
    answers["GET /v1/platform/payment-mode"] = () => ok({ ...MODE, channels: { razorpay: true, appStore: false, googlePlay: true } });
    const user = userEvent.setup();
    renderWithProviders(<OneTimePaymentPanel />);
    const warning = await screen.findByTestId("one-time-store-warning");
    expect(warning).toHaveTextContent("Google Play is set up on this server");
    expect(warning).not.toHaveTextContent("App Store");
    await user.type(screen.getByLabelText("Google Play product ID"), "eatinsta_onetime");
    expect(screen.queryByTestId("one-time-store-warning")).not.toBeInTheDocument();
  });

  it("shows the server's word beside the box it is about", async () => {
    answers["GET /v1/platform/one-time-payment"] = () => ok({ oneTimePayment: ONE_TIME });
    answers["PATCH /v1/platform/one-time-payment"] = () =>
      fail(422, { code: "VALIDATION_FAILED", message: "Some fields are invalid", details: { fields: { googleProductId: ["Already used by the plan “Pro”"] } } });
    const user = userEvent.setup();
    renderWithProviders(<OneTimePaymentPanel />);
    await user.type(await screen.findByLabelText("Google Play product ID"), "pro_lifetime");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Already used by the plan “Pro”")).toBeInTheDocument();
  });

  it("loads as a skeleton of the form, then fails in the same frame with a retry", async () => {
    answers["GET /v1/platform/one-time-payment"] = () => fail(500, { code: "INTERNAL", message: "Something broke" });
    renderWithProviders(<OneTimePaymentPanel />);
    expect(screen.getByRole("status", { name: "Loading the one-time payment" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Try again|Retry/ })).toBeInTheDocument();
    expect(screen.getByText("One-time payment")).toBeInTheDocument();
  });

  it("the payment switch goes to the server, and says when it acts as Off", async () => {
    answers["GET /v1/platform/payment-mode"] = () => ok({ ...MODE, oneTimePayment: false });
    answers["PUT /v1/platform/payment-mode"] = (c) => ok({ ...MODE, storePaymentMode: c.body?.storePaymentMode });
    const user = userEvent.setup();
    renderWithProviders(<StorePaymentPanel />);
    expect(await screen.findByText("Create the one-time payment above first: until then this acts as Off.")).toBeInTheDocument();
    await pickOption(user, screen.getByRole("combobox", { name: "Ask new stores to pay" }), "Required: owners pay before their key");
    await waitFor(() => expect(sent("PUT", "/v1/platform/payment-mode")[0]?.body).toEqual({ storePaymentMode: "REQUIRED" }));
  });

  it("locked pages: a dropdown per page; Save sends the pages locked until paid", async () => {
    answers["PUT /v1/platform/page-locks"] = (c) => ok({ pages: [] , echo: c.body });
    const user = userEvent.setup();
    renderWithProviders(<PageLocksPanel />);
    await screen.findByText("Purchase orders");
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();
    await pickOption(user, screen.getByRole("combobox", { name: "Purchase orders" }), "Locked until paid");
    await pickOption(user, screen.getByRole("combobox", { name: "Earnings" }), "Open to everyone");
    await user.click(save);
    await waitFor(() => expect(sent("PUT", "/v1/platform/page-locks")[0]?.body).toEqual({ locked: ["REPORTS", "PURCHASE_ORDERS"] }));
  });

  it("app purchase: an https video link and the Android choice go to the server", async () => {
    answers["PUT /v1/platform/app-purchase"] = (c) => ok({ introVideoUrl: null, androidIndiaBilling: "PLAY_AND_RAZORPAY", ...c.body });
    const user = userEvent.setup();
    renderWithProviders(<AppPurchasePanel />);
    const box = await screen.findByLabelText("Video before the payment page");
    await user.type(box, "http://not-secure.example/v.mp4");
    expect(screen.getByText("An https link")).toBeInTheDocument();
    await user.clear(box);
    await user.type(box, "https://youtu.be/abc");
    await pickOption(user, screen.getByRole("combobox", { name: "Android phones in India pay with" }), "Razorpay only (builds outside Play)");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(sent("PUT", "/v1/platform/app-purchase")[0]?.body).toEqual({ introVideoUrl: "https://youtu.be/abc", androidIndiaBilling: "RAZORPAY_ONLY" }),
    );
  });
});

describe("Discount coupons", () => {
  it("lists coupons with their discount, uses and status; search and status go to the server", async () => {
    answers["GET /v1/platform/discount-coupons"] = () =>
      ok({
        items: [coupon(), coupon({ id: "c2", code: "FLAT1500", kind: "AMOUNT", percentOff: null, amountOffMinor: 150_000, maxUses: 1, uses: 1, status: "PAUSED", note: null })],
        total: 2,
        page: 1,
        limit: 50,
      });
    const user = userEvent.setup();
    renderWithProviders(<DiscountCouponsPage />);
    expect(await screen.findByText("LAUNCH25")).toBeInTheDocument();
    expect(screen.getByText("25% off")).toBeInTheDocument();
    expect(screen.getByText("₹1,500.00 off")).toBeInTheDocument();
    expect(screen.getByText("Used up")).toBeInTheDocument();
    expect(screen.getByText("Paused")).toBeInTheDocument();
    expect(screen.getByText("Launch week")).toBeInTheDocument();

    await user.type(screen.getByRole("textbox", { name: "Search coupons" }), "launch");
    await waitFor(() => expect(calls.some((c) => c.path === "/v1/platform/discount-coupons" && c.query.get("q") === "launch")).toBe(true));
    if (!screen.queryByRole("tablist", { name: "Status" })) await user.click(screen.getByRole("button", { name: /^Filters/ }));
    await user.click(within(await screen.findByRole("tablist", { name: "Status" })).getByRole("tab", { name: "Scheduled" }));
    await waitFor(() => expect(calls.some((c) => c.path === "/v1/platform/discount-coupons" && c.query.get("status") === "SCHEDULED")).toBe(true));
  });

  it("adds a coupon: the code upper-cased, a percentage, a use limit; the preview prices it on the one-time payment", async () => {
    answers["GET /v1/platform/one-time-payment"] = () => ok({ oneTimePayment: ONE_TIME });
    answers["POST /v1/platform/discount-coupons"] = (c) => ok(coupon({ ...c.body, id: "c9" }), 201);
    const user = userEvent.setup();
    renderWithProviders(<DiscountCouponsPage />);
    await screen.findByText("LAUNCH25");
    await user.click(screen.getByRole("button", { name: "Add coupon" }));
    const dialog = await screen.findByRole("dialog", { name: "Add coupon" });
    const add = within(dialog).getByRole("button", { name: "Add coupon" });
    expect(add).toBeDisabled();

    await user.type(within(dialog).getByLabelText(/Code/), "ab1");
    expect(within(dialog).getByText("4 to 20 letters and digits")).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText(/Code/));
    await user.type(within(dialog).getByLabelText(/Code/), "newyear20");
    await user.type(within(dialog).getByLabelText(/Percent off/), "100");
    expect(within(dialog).getByText("More than 0 and less than 100")).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText(/Percent off/));
    await user.type(within(dialog).getByLabelText(/Percent off/), "20");
    await user.type(within(dialog).getByLabelText("Use limit"), "50");
    expect(await within(dialog).findByText("₹3,200.00")).toBeInTheDocument();

    await user.click(add);
    await waitFor(() =>
      expect(sent("POST", "/v1/platform/discount-coupons")[0]?.body).toEqual({
        code: "NEWYEAR20",
        kind: "PERCENT",
        percentOff: 20,
        amountOffMinor: null,
        validFrom: null,
        validTo: null,
        maxUses: 50,
        note: null,
      }),
    );
  });

  it("an amount off, and a window that ends before it starts is refused before sending", async () => {
    answers["POST /v1/platform/discount-coupons"] = (c) => ok(coupon({ ...c.body, id: "c8" }), 201);
    const user = userEvent.setup();
    renderWithProviders(<DiscountCouponsPage />);
    await screen.findByText("LAUNCH25");
    await user.click(screen.getByRole("button", { name: "Add coupon" }));
    const dialog = await screen.findByRole("dialog", { name: "Add coupon" });
    await user.type(within(dialog).getByLabelText(/Code/), "FLAT500");
    await pickOption(user, within(dialog).getByRole("combobox", { name: /Discount type/ }), "Amount off (₹)");
    await user.type(within(dialog).getByLabelText(/Amount off/), "500");
    await user.type(within(dialog).getByLabelText("Starts"), "2027-01-10T10:00");
    await user.type(within(dialog).getByLabelText("Ends"), "2027-01-01T10:00");
    expect(within(dialog).getByText("Must be after the start")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Add coupon" })).toBeDisabled();
    await user.clear(within(dialog).getByLabelText("Ends"));
    await user.click(within(dialog).getByRole("button", { name: "Add coupon" }));
    await waitFor(() => expect(sent("POST", "/v1/platform/discount-coupons")).toHaveLength(1));
    const body = sent("POST", "/v1/platform/discount-coupons")[0]!.body!;
    expect(body).toMatchObject({ code: "FLAT500", kind: "AMOUNT", percentOff: null, amountOffMinor: 50_000, validTo: null });
    expect(new Date(String(body.validFrom)).getTime()).toBe(new Date("2027-01-10T10:00").getTime());
  });

  it("the server's word lands beside the code", async () => {
    answers["POST /v1/platform/discount-coupons"] = () =>
      fail(422, { code: "VALIDATION_FAILED", message: "Some fields are invalid", details: { fields: { code: ["Already used by an influencer code"] } } });
    const user = userEvent.setup();
    renderWithProviders(<DiscountCouponsPage />);
    await screen.findByText("LAUNCH25");
    await user.click(screen.getByRole("button", { name: "Add coupon" }));
    const dialog = await screen.findByRole("dialog", { name: "Add coupon" });
    await user.type(within(dialog).getByLabelText(/Code/), "RAVI30");
    await user.type(within(dialog).getByLabelText(/Percent off/), "30");
    await user.click(within(dialog).getByRole("button", { name: "Add coupon" }));
    expect(await within(dialog).findByText("Already used by an influencer code")).toBeInTheDocument();
  });

  it("edits a coupon without its code, and pauses and archives from the row menu", async () => {
    answers["PATCH /v1/platform/discount-coupons/c1"] = (c) => ok(coupon({ ...c.body }));
    answers["POST /v1/platform/discount-coupons/c1/archive"] = () => ok(coupon({ status: "ARCHIVED" }));
    const user = userEvent.setup();
    renderWithProviders(<DiscountCouponsPage />);
    await screen.findByText("LAUNCH25");

    await user.click(screen.getByRole("button", { name: "Actions for LAUNCH25" }));
    await user.click(await screen.findByRole("menuitem", { name: "Edit coupon" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit LAUNCH25" });
    expect(within(dialog).getByLabelText(/Code/)).toBeDisabled();
    await user.clear(within(dialog).getByLabelText(/Percent off/));
    await user.type(within(dialog).getByLabelText(/Percent off/), "30");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(sent("PATCH", "/v1/platform/discount-coupons/c1")[0]?.body).toEqual({
      kind: "PERCENT", percentOff: 30, amountOffMinor: null, validFrom: null, validTo: null, maxUses: 100, note: "Launch week",
    }));

    await user.click(screen.getByRole("button", { name: "Actions for LAUNCH25" }));
    await user.click(await screen.findByRole("menuitem", { name: "Pause" }));
    await waitFor(() => expect(sent("PATCH", "/v1/platform/discount-coupons/c1").some((c) => c.body?.paused === true)).toBe(true));

    await user.click(screen.getByRole("button", { name: "Actions for LAUNCH25" }));
    await user.click(await screen.findByRole("menuitem", { name: "Archive" }));
    await waitFor(() => expect(sent("POST", "/v1/platform/discount-coupons/c1/archive")).toHaveLength(1));
  });

  it("says so when there are none yet", async () => {
    answers["GET /v1/platform/discount-coupons"] = () => ok({ items: [], total: 0, page: 1, limit: 50 });
    renderWithProviders(<DiscountCouponsPage />);
    expect(await screen.findByText("No coupons yet")).toBeInTheDocument();
  });
});

describe("Giving the one-time payment by hand", () => {
  it("is not offered to a business that already has it for life", async () => {
    answers["GET /v1/platform/subscriptions/u2"] = () =>
      ok({
        user: { id: "u2", name: "Asha", email: "asha@example.com", billing: "IN_APP", deleted: false },
        access: { tier: "OFFLINE", offlineForLife: true, cloudUntil: null, unpaidLocks: [] },
        businesses: [{ id: "b1", name: "Asha Sweets", businessKey: "EB-0000-0001", status: "ACTIVE", notStarted: false, access: { tier: "OFFLINE", offlineForLife: true, cloudUntil: null, unpaidLocks: [] }, paid: { lifetime: true, cloudUntil: null } }],
        lockedPages: [],
        periods: [],
        payments: [],
      });
    answers["GET /v1/platform/plans"] = () =>
      ok([{ id: "ot1", kind: "ONE_TIME", name: "One-time payment", tagline: null, features: [], monthlyPriceMinor: null, yearlyPriceMinor: null, lifetimePriceMinor: 400_000, mrpMinor: 1_000_000, appleProductId: null, googleProductId: null, popular: false, sortOrder: 0, aiDailyQuestions: null, aiMonthlyQuestions: null, archivedAt: null }]);
    const user = userEvent.setup();
    renderWithProviders(<AccountPlan userId="u2" />);
    await user.click(await screen.findByRole("button", { name: "Give a plan" }));
    const dialog = await screen.findByRole("dialog", { name: "Give a plan" });
    expect(await within(dialog).findByText("This business already has it for life")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/Note/), "Paid in cash");
    expect(within(dialog).getByRole("button", { name: "Give plan" })).toBeDisabled();
  });

  it("picks the one-time payment, gives it for life only", async () => {
    answers["GET /v1/platform/subscriptions/u1"] = () =>
      ok({
        user: { id: "u1", name: "Ravi Kumar", email: "ravi@example.com", billing: "IN_APP", deleted: false },
        access: { tier: "FREE", offlineForLife: false, cloudUntil: null, unpaidLocks: [] },
        businesses: [{ id: "b1", name: "Ravi Stores", businessKey: "EB-0000-0001", status: "ACTIVE", notStarted: false, access: { tier: "FREE", offlineForLife: false, cloudUntil: null, unpaidLocks: [] }, paid: { lifetime: false, cloudUntil: null } }],
        lockedPages: [],
        periods: [],
        payments: [],
      });
    answers["GET /v1/platform/plans"] = () =>
      ok([{ id: "ot1", kind: "ONE_TIME", name: "One-time payment", tagline: null, features: [], monthlyPriceMinor: null, yearlyPriceMinor: null, lifetimePriceMinor: 400_000, mrpMinor: 1_000_000, appleProductId: null, googleProductId: null, popular: false, sortOrder: 0, aiDailyQuestions: null, aiMonthlyQuestions: null, archivedAt: null }]);
    answers["POST /v1/platform/subscriptions/u1/give"] = () => ok({});
    const user = userEvent.setup();
    renderWithProviders(<AccountPlan userId="u1" />);
    await user.click(await screen.findByRole("button", { name: "Give a plan" }));
    const dialog = await screen.findByRole("dialog", { name: "Give a plan" });
    await waitFor(() => expect(within(dialog).getByRole("combobox", { name: /Plan/ })).toHaveTextContent("One-time payment"));
    expect(within(dialog).getByRole("combobox", { name: /Length/ })).toHaveTextContent("One-time (for life)");
    await user.click(within(dialog).getByRole("combobox", { name: /Length/ }));
    const listbox = await screen.findByRole("listbox");
    expect(within(listbox).getAllByRole("option").map((o) => o.textContent)).toEqual(["One-time (for life)"]);
    await user.keyboard("{Escape}");
    await user.type(within(dialog).getByLabelText(/Amount collected/), "4000");
    await user.type(within(dialog).getByLabelText(/Note/), "Paid in cash");
    await user.click(within(dialog).getByRole("button", { name: "Give plan" }));
    await waitFor(() =>
      expect(sent("POST", "/v1/platform/subscriptions/u1/give")[0]?.body).toEqual({ businessId: "b1", planId: "ot1", period: "LIFETIME", amountMinor: 400_000, note: "Paid in cash" }),
    );
  });
});
