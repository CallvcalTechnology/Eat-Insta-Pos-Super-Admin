// Admin control of payments and plans (pos-backend D62): one payment and its refund, and giving,
// moving and revoking an account's plan.

import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { pickOption, renderWithProviders } from "./utils";
import PaymentPage from "@/app/(app)/payments/[id]/page";
import { AccountPlan } from "@/components/subscriptions/account-plan";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/payments/p1",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({ id: "p1" }),
}));

const ok = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ success: true, data }), { status, headers: { "content-type": "application/json" } });

interface Call {
  method: string;
  path: string;
  body: Record<string, unknown> | undefined;
}
let calls: Call[];
let answer: (c: Call) => Response;

beforeEach(() => {
  window.sessionStorage.clear();
  window.sessionStorage.setItem("eia.accessToken", "access-1");
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const u = new URL(url);
      const call = { method: init.method ?? "GET", path: u.pathname, body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined };
      calls.push(call);
      return answer(call);
    }),
  );
});

const SHOP = { id: "b1", name: "Asha Sweets", businessKey: "EB-0000-0001" };
const period = (over: object = {}) => ({
  id: "per1",
  paymentId: "p1",
  planName: "EatInsta Pro",
  provider: "RAZORPAY",
  startsAt: "2026-12-01T06:30:00.000Z",
  endsAt: "2027-01-01T06:30:00.000Z",
  lifetime: false,
  revokedAt: null,
  revokedReason: null,
  originalEndsAt: null,
  state: "RUNNING",
  business: SHOP,
  ...over,
});

const payment = (over: object = {}) => ({
  id: "p1",
  planName: "EatInsta Pro",
  period: "MONTH",
  amountMinor: 49_900,
  currency: "INR",
  status: "PAID",
  provider: "RAZORPAY",
  razorpayOrderId: "order_1",
  razorpayPaymentId: "pay_1",
  storeTransactionId: null,
  storeProductId: null,
  paidAt: "2026-12-01T06:30:00.000Z",
  refundedAt: null,
  refundReason: null,
  refundedMinor: null,
  createdAt: "2026-12-01T06:29:00.000Z",
  couponCode: null,
  listPriceMinor: null,
  discountMinor: 0,
  recordedByName: null,
  adminNote: null,
  playReport: null,
  user: { id: "u1", name: "Asha Rao", email: "asha@example.com", billing: "IN_APP" },
  business: SHOP,
  paidPeriod: period(),
  can: { recheck: false, refund: true, refundableMinor: 49_900 },
  ...over,
});

describe("one payment", () => {
  it("refunds part of a Razorpay payment, with a reason", async () => {
    const user = userEvent.setup();
    answer = (c) =>
      c.method === "POST"
        ? ok({ refundedMinor: 10_000, whole: false, refundStatus: "processed", payment: payment({ refundedMinor: 10_000 }) })
        : ok(payment());
    renderWithProviders(<PaymentPage />);
    await user.click(await screen.findByRole("button", { name: /Refund/ }));
    const amount = screen.getByLabelText(/Amount/);
    await user.clear(amount);
    await user.type(amount, "100");
    await user.type(screen.getByLabelText(/Why/), "Goodwill for slow support");
    await user.click(screen.getByRole("button", { name: "Refund part" }));
    await waitFor(() => expect(calls.find((c) => c.method === "POST")).toBeDefined());
    const sent = calls.find((c) => c.method === "POST")!;
    expect(sent.path).toBe("/v1/platform/payments/p1/refund");
    expect(sent.body).toEqual({ amountMinor: 10_000, reason: "Goodwill for slow support" });
  });

  it("shows the tax invoice with its download, or why there is none yet", async () => {
    const user = userEvent.setup();
    const invoice = {
      number: "EI/26-27/000001", issuedAt: "2026-12-29T06:30:00.000Z", buyerName: "Asha Foods LLP", buyerGstin: "29AAGCB7383J1Z4",
      totalMinor: 400_000, taxMinor: 61_017, emailedTo: "asha@example.com", emailedAt: null, emailError: "Email sending is off",
    };
    answer = (c) => (c.path.endsWith("/invoice") ? ok({ fileName: "invoice.pdf", pdfBase64: btoa("%PDF-") }) : ok(payment({ invoice, invoicePending: null })));
    const made = vi.fn<(blob: Blob) => string>(() => "blob:x");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: made, revokeObjectURL: vi.fn() }));
    const { unmount } = renderWithProviders(<PaymentPage />);
    expect(await screen.findByText("EI/26-27/000001")).toBeInTheDocument();
    expect(screen.getByText("GSTIN 29AAGCB7383J1Z4")).toBeInTheDocument();
    expect(screen.getByText("Email sending is off")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Download PDF/ }));
    await waitFor(() => expect(made).toHaveBeenCalled());
    expect(made.mock.calls[0]![0].type).toBe("application/pdf");
    unmount();

    answer = () => ok(payment({ invoice: null, invoicePending: { error: "Google Play did not answer" } }));
    renderWithProviders(<PaymentPage />);
    expect(await screen.findByText(/Google Play did not answer/)).toBeInTheDocument();
  });

  it("says that GST invoices are switched off", async () => {
    answer = () => ok(payment({ invoice: null, invoicePending: { error: null, held: true } }));
    renderWithProviders(<PaymentPage />);
    expect(await screen.findByText(/GST invoices are switched off/)).toBeInTheDocument();
    expect(screen.queryByText(/Tried again every hour/)).not.toBeInTheDocument();
  });

  it("offers re-check for an unfinished Razorpay order, and no refund", async () => {
    answer = () => ok(payment({ status: "CREATED", paidAt: null, paidPeriod: null, can: { recheck: true, refund: false, refundableMinor: 0 } }));
    renderWithProviders(<PaymentPage />);
    expect(await screen.findByRole("button", { name: /Re-check with Razorpay/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Refund/ })).not.toBeInTheDocument();
  });
});

const ACCESS = { tier: "CLOUD", offlineForLife: false, cloudUntil: "2027-01-01T06:30:00.000Z" };
const account = (over: object = {}) => ({
  user: { id: "u1", name: "Asha Rao", email: "asha@example.com", billing: "IN_APP", deleted: false },
  access: ACCESS,
  businesses: [{ ...SHOP, status: "ACTIVE", notStarted: false, access: ACCESS, paid: { lifetime: false, cloudUntil: ACCESS.cloudUntil } }],
  periods: [period()],
  payments: [{ ...payment(), adminNote: null, recordedByName: null }],
  ...over,
});

describe("an account's plan", () => {
  it("gives a plan by hand: plan, length, amount in rupees and a note", async () => {
    const user = userEvent.setup();
    answer = (c) => {
      if (c.path === "/v1/platform/plans") return ok([{ id: "pl1", name: "EatInsta Pro" }]);
      return ok(account());
    };
    renderWithProviders(<AccountPlan userId="u1" />);
    await user.click(await screen.findByRole("button", { name: /Give a plan/ }));
    await pickOption(user, screen.getByLabelText(/^Plan/), "EatInsta Pro");
    await pickOption(user, screen.getByLabelText(/^Length/), "One year");
    await user.type(screen.getByLabelText(/Amount collected/), "4990");
    await user.type(screen.getByLabelText(/Note/), "Paid by bank transfer");
    await user.click(screen.getByRole("button", { name: "Give plan" }));
    await waitFor(() => expect(calls.find((c) => c.method === "POST")).toBeDefined());
    const sent = calls.find((c) => c.method === "POST")!;
    expect(sent.path).toBe("/v1/platform/subscriptions/u1/give");
    // Their only business is chosen for you.
    expect(sent.body).toEqual({ businessId: SHOP.id, planId: "pl1", period: "YEAR", amountMinor: 499_000, note: "Paid by bank transfer" });
  });

  it("revokes a period with a reason", async () => {
    const user = userEvent.setup();
    answer = (c) => (c.method === "POST" ? ok(period({ state: "REVOKED" })) : ok(account()));
    renderWithProviders(<AccountPlan userId="u1" />);
    await user.click(await screen.findByRole("button", { name: /Actions for EatInsta Pro/ }));
    await user.click(await screen.findByRole("menuitem", { name: /Revoke/ }));
    // Each business has a key of its own: the owner's others go on.
    expect(screen.getByRole("dialog")).toHaveTextContent("that business's key is withdrawn too");
    await user.type(screen.getByLabelText(/Why/), "Given by mistake");
    await user.click(screen.getByRole("button", { name: "Revoke" }));
    await waitFor(() => expect(calls.find((c) => c.method === "POST")).toBeDefined());
    expect(calls.find((c) => c.method === "POST")).toMatchObject({ path: "/v1/platform/subscription-periods/per1/revoke", body: { reason: "Given by mistake" } });
  });
});
