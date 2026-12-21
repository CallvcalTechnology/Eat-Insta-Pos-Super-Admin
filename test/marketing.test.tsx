// Influencer marketing (EATINSTA_INFLUENCER_MARKETING_DESIGN.md): how counts are typed, what
// onboarding still needs, the creator brief, the Influencers list, an onboarding step's save, the
// payout dialog's suggestion, and marking a sale refunded.

import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "./utils";
import InfluencersPage from "@/app/(app)/influencers/page";
import OnboardPage from "@/app/(app)/influencers/[id]/onboard/page";
import { missingOf, stepDone } from "@/components/marketing/onboarding/steps";
import { briefText } from "@/components/marketing/onboarding/launch-step";
import { PayoutDialog } from "@/components/marketing/payout-dialog";
import { parseCount, profileDraft, profileInput } from "@/components/marketing/profile-form";
import { ReferralsTab } from "@/components/marketing/record/referrals-tab";
import { WalletTab } from "@/components/marketing/record/wallet-tab";
import { SalesTable } from "@/components/marketing/sales-table";
import type { CouponRow, InfluencerDetail, ProgramSettings, SaleRow } from "@/lib/api/types";

let search = new URLSearchParams();
const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push }),
  usePathname: () => "/influencers",
  useSearchParams: () => search,
  useParams: () => ({ id: "i1" }),
}));

const ok = (data: unknown, status = 200) => new Response(JSON.stringify({ success: true, data }), { status, headers: { "content-type": "application/json" } });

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
  push.mockReset();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const u = new URL(url);
      const call = { method: init.method ?? "GET", path: u.pathname, query: u.searchParams, body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined };
      calls.push(call);
      return answer(call);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const PROGRAM: ProgramSettings = {
  flashDiscountPercent: 30, flashHours: 24, creatorDiscountPercent: 10, standardCommissionPercent: 20, goodCommissionPercent: 25, premiumCommissionPercent: 30,
  gstPercent: 18, holdDays: 30, tdsPercent: 2, tdsNoPanPercent: 20, tdsThresholdMinor: 2_000_000, landingUrl: "https://play.google.com/store/apps/details?id=x", kitUrl: null,
  updatedAt: "2026-12-09T00:00:00.000Z",
};

const coupon = (over: Partial<CouponRow> = {}): CouponRow => ({
  id: "c1", code: "RANVEER30", kind: "FLASH", discountPercent: 30, validFrom: null, validTo: null, maxUses: null, status: "WAITING", uses: 0, revenueMinor: 0,
  influencer: { id: "i1", name: "Ranveer Brar", stage: "ONBOARDING", archived: false }, createdAt: "2026-12-09T00:00:00.000Z", ...over,
});

const record = (over: Partial<InfluencerDetail> = {}): InfluencerDetail => ({
  id: "i1", name: "Ranveer Brar", youtubeHandle: null, youtubeSubscribers: null, instagramHandle: "ranveer.brar", instagramFollowers: 1_200_000, engagementPercent: 2.5,
  niche: "FOOD_CREATOR", audienceFit: "HIGH", stage: "NEGOTIATING", commissionPercent: null, city: "Mumbai", onboardedAt: null, archivedAt: null, createdAt: "2026-12-01T00:00:00.000Z",
  email: null, phone: null, language: null, notes: null, agreementSignedOn: null, agreementRef: null, agreedTerms: [], legalName: null, pan: null, gstin: null,
  payoutMethod: null, upiId: null, bankAccountName: null, bankAccountNumber: null, bankIfsc: null, payTo: null, linkSlug: null, linkUrl: null, links: [], kitSentOn: null,
  goesLiveAt: null, contentDone: [], coupons: [], posts: [], clicksByDay: [], stats: { clicks: 0, sales: 0, revenueMinor: 0, owedMinor: 0 },
  commission: { ON_HOLD: { count: 0, commissionMinor: 0 }, PAYABLE: { count: 0, commissionMinor: 0 }, PAID: { count: 0, commissionMinor: 0 }, VOID: { count: 0, commissionMinor: 0 }, revenueMinor: 0 },
  ...over,
});

describe("Influencer marketing: the rules on screen", () => {
  it("reads counts the way creators say them", () => {
    expect(parseCount("250K")).toBe(250_000);
    expect(parseCount("1.2m")).toBe(1_200_000);
    expect(parseCount("2.5L")).toBe(250_000);
    expect(parseCount("1,20,000")).toBe(120_000);
    expect(parseCount("")).toBeNull();
    expect(parseCount("lots")).toBeNaN();
    const read = profileInput({ ...profileDraft(), name: " Kabita ", instagramFollowers: "1.5M", engagementPercent: "3.5", audienceFit: "none" });
    expect(read).toEqual({ input: expect.objectContaining({ name: "Kabita", instagramFollowers: 1_500_000, engagementPercent: 3.5, audienceFit: null, email: null }) });
    expect(profileInput({ ...profileDraft(), name: "", youtubeSubscribers: "many" })).toEqual({ errors: { name: "Required", youtubeSubscribers: "A count, like 1.2M or 250K" } });
  });

  it("onboarding's steps say what is missing, as the server checks it", () => {
    const fresh = record();
    expect(missingOf(fresh)).toEqual({
      agreement: ["Commission rate", "Date the agreement was signed", "All three terms"],
      payout: ["Legal name", "PAN", "UPI ID or bank details"],
      codes: ["Their codes and link"],
    });
    const ready = record({
      commissionPercent: 20, agreementSignedOn: "2026-12-01", agreedTerms: ["DISCLOSURE", "NO_COUPON_SITES", "CONTENT_REVIEW"], legalName: "R B", pan: "ABCDE1234F",
      payoutMethod: "UPI", upiId: "rb@okhdfc", linkSlug: "ranveer", coupons: [coupon(), coupon({ id: "c2", code: "RANVEER10", kind: "CREATOR" })],
    });
    expect(missingOf(ready)).toEqual({ agreement: [], payout: [], codes: [] });
    expect(stepDone(ready, "codes")).toBe(true);
    // A replaced code does not count.
    expect(stepDone(record({ ...ready, coupons: [coupon({ status: "RETIRED" }), coupon({ id: "c2", kind: "CREATOR" })] }), "codes")).toBe(false);
  });

  it("the brief carries their codes, the window, their link and the ASCI rule", () => {
    const brief = briefText(record({
      linkUrl: "https://api.eatinsta.com/r/ranveer",
      links: [
        { app: "IQ", name: "EatInsta POS IQ", url: "https://api.eatinsta.com/r/ranveer/iq" },
        { app: "LABH", name: "Labh IQ POS", url: "https://api.eatinsta.com/r/ranveer/labh" },
      ],
      coupons: [coupon(), coupon({ id: "c2", code: "RANVEER10", kind: "CREATOR", discountPercent: 10 })] }), PROGRAM);
    expect(brief).toContain("Launch code: RANVEER30: 30% off for the first 24 hours");
    expect(brief).toContain("Creator code: RANVEER10: 10% off after that");
    expect(brief).toContain("• EatInsta POS IQ: https://api.eatinsta.com/r/ranveer/iq");
    expect(brief).toContain("• Labh IQ POS: https://api.eatinsta.com/r/ranveer/labh");
    expect(brief).toContain("• Demo: works offline");
    expect(brief).toMatch(/label the post as an ad upfront/);
  });
});

describe("Influencers list", () => {
  it("asks the server for the filters, and shows the pipeline against the plan", async () => {
    answer = (c) =>
      c.path === "/v1/platform/marketing/influencers"
        ? ok({
            items: [{ ...record(), stats: { clicks: 120, sales: 3, revenueMinor: 104_790, owedMinor: 17_760 } }],
            total: 1, page: 1, limit: 50,
            stageCounts: { RESEARCHING: 60, SHORTLISTED: 20, CONTACTED: 6, NEGOTIATING: 3, ONBOARDING: 1, PARTNER: 4, PAUSED: 1, DECLINED: 5 },
          })
        : ok(null);
    renderWithProviders(<InfluencersPage />);
    expect(await screen.findByText("Ranveer Brar")).toBeInTheDocument();
    const list = calls.find((c) => c.path === "/v1/platform/marketing/influencers")!;
    expect(Object.fromEntries(list.query)).toMatchObject({ archived: "false", sort: "newest", page: "1", limit: "50" });
    const metric = (label: string) => document.querySelector(`[data-metric="${label}"]`)!;
    expect(metric("Researched")).toHaveTextContent("100");
    expect(metric("Shortlisted or further")).toHaveTextContent("35");
    expect(metric("In talks")).toHaveTextContent("10");
    expect(metric("Partners")).toHaveTextContent("4");
    expect(screen.getByText("1.2M")).toBeInTheDocument();
    expect(screen.getByText("₹177.60")).toBeInTheDocument();
  });
});

describe("Onboarding", () => {
  it("the agreement step saves the tier, the date and the terms, and moves them to Onboarding", async () => {
    search = new URLSearchParams("step=agreement");
    let saved: Record<string, unknown> | undefined;
    answer = (c) => {
      if (c.path === "/v1/platform/marketing/program") return ok(PROGRAM);
      if (c.method === "PATCH") {
        saved = c.body;
        return ok(record({ ...c.body, stage: "ONBOARDING" } as Partial<InfluencerDetail>));
      }
      return ok(record());
    };
    const user = userEvent.setup();
    renderWithProviders(<OnboardPage />);
    expect(await screen.findByRole("heading", { name: "2. Agreement" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Agreement signed on"), "2026-12-01");
    for (const term of ["Labels paid content as an ad", "Shares codes only with their audience", "Shows us content before posting"]) {
      await user.click(screen.getByRole("checkbox", { name: new RegExp(term) }));
    }
    await user.click(screen.getByRole("button", { name: "Save and continue" }));
    await waitFor(() => expect(saved).toBeDefined());
    expect(saved).toEqual({
      commissionPercent: 20,
      agreementSignedOn: "2026-12-01",
      agreementRef: null,
      agreedTerms: ["DISCLOSURE", "NO_COUPON_SITES", "CONTENT_REVIEW"],
      stage: "ONBOARDING",
    });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/influencers/i1/onboard?step=payout"));
  });
});

describe("Payouts and refunds", () => {
  it("the payout dialog shows the server's TDS and GST, and sends what is typed", async () => {
    let sent: Record<string, unknown> | undefined;
    answer = (c) => {
      if (c.path === "/v1/platform/marketing/payouts/preview")
        return ok({
          influencer: { id: "i1", name: "Ranveer Brar", hasPan: true, gstin: "29ABCDE1234F1Z5", payoutMethod: "UPI", payTo: "UPI rb@okhdfc" },
          saleCount: 2, commissionMinor: 11_840, adjustmentsMinor: 0, gstMinor: 2_131, tdsMinor: 237, tdsPercent: 2,
          year: { commissionMinor: 1_995_000, tdsMinor: 0, thresholdMinor: 2_000_000 },
        });
      if (c.method === "POST" && c.path === "/v1/platform/marketing/payouts") {
        sent = c.body;
        return ok({ id: "po1" }, 201);
      }
      return ok({ items: [], total: 0, page: 1, limit: 200, stageCounts: {} });
    };
    const user = userEvent.setup();
    renderWithProviders(<PayoutDialog influencerId="i1" onClose={() => undefined} />);
    expect(await screen.findByText("UPI rb@okhdfc")).toBeInTheDocument();
    expect(screen.getByLabelText(/GST on their invoice/)).toHaveValue("21.31");
    expect(screen.getByLabelText(/TDS \(₹\)/)).toHaveValue("2.37");
    // ₹118.40 + ₹21.31 − ₹2.37
    expect(screen.getByText("₹137.34")).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Reference \(UTR\)/), "UTR123");
    await user.click(screen.getByRole("button", { name: "Record ₹137.34" }));
    await waitFor(() => expect(sent).toBeDefined());
    expect(sent).toMatchObject({ influencerId: "i1", expectedCommissionMinor: 11_840, gstMinor: 2_131, tdsMinor: 237, method: "UPI", reference: "UTR123", invoiceNo: null });
  });

  it("marking a sale refunded needs a reason and cancels only that sale's commission", async () => {
    answer = () => ok(null);
    const sale: SaleRow = {
      id: "s1", createdAt: "2026-12-09T10:00:00.000Z", influencer: { id: "i1", name: "Ranveer Brar" }, couponCode: "RANVEER30",
      buyer: { id: "u1", name: "Asha Rao", email: "asha@example.com" }, planName: "Pro", period: "MONTH", app: "IQ", listPriceMinor: 49_900, discountPercent: 30, gstPercent: 18, discountMinor: 14_970,
      paidMinor: 34_930, netMinor: 29_602, commissionPercent: 20, commissionMinor: 5_920, state: "ON_HOLD", payableFrom: "2027-01-08T10:00:00.000Z", payoutId: null, voidReason: null,
    };
    const user = userEvent.setup();
    renderWithProviders(<SalesTable rows={[sale]} />);
    const row = screen.getByText("Asha Rao").closest("tr")!;
    expect(within(row).getByText("₹349.30")).toBeInTheDocument();
    expect(within(row).getByText("20% of ₹296.02")).toBeInTheDocument();
    await user.click(within(row).getByRole("button", { name: /Actions for the sale/ }));
    await user.click(await screen.findByRole("menuitem", { name: /Mark refunded/ }));
    const dialog = await screen.findByRole("dialog");
    const confirm = within(dialog).getByRole("button", { name: "Mark refunded" });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/Reason/), "Refunded in Razorpay");
    await user.click(confirm);
    await waitFor(() => expect(calls.find((c) => c.method === "POST")).toMatchObject({ path: "/v1/platform/marketing/sales/s1/refund", body: { reason: "Refunded in Razorpay" } }));
  });
});

describe("Referrals and wallet (backend D68)", () => {
  it("the wallet shows what is owed, each entry with its balance, and an amount taken needs a reason", async () => {
    answer = (c) =>
      c.method === "POST"
        ? ok(null, 201)
        : ok({
            summary: { balanceMinor: 57_401, onHoldMinor: 0, payableMinor: 57_401, openAdjustmentsMinor: 50_000, earnedMinor: 57_401, paidOutMinor: 0 },
            items: [
              { id: "w2", kind: "ADJUSTMENT", amountMinor: 50_000, balanceMinor: 57_401, note: "Launch bonus", createdBy: "Sonu", createdAt: "2026-12-21T10:00:00.000Z", sale: null, payout: null, settledPayoutId: null },
              { id: "w1", kind: "COMMISSION", amountMinor: 7_401, balanceMinor: 7_401, note: "RANVEER30", createdBy: "System", createdAt: "2026-12-20T10:00:00.000Z", sale: { id: "s1", couponCode: "RANVEER30" }, payout: null, settledPayoutId: null },
            ],
            total: 2, page: 1, limit: 50,
          });
    const user = userEvent.setup();
    renderWithProviders(<WalletTab influencer={record()} />);
    expect(await screen.findByText("Waiting for the next payout")).toBeInTheDocument();
    expect(screen.getByText("+₹500.00")).toBeInTheDocument();
    expect(screen.getAllByText("₹574.01").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /Add or take an amount/ }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("tab", { name: "Take from it" }));
    await user.type(within(dialog).getByLabelText(/Amount/), "74.01");
    const take = within(dialog).getByRole("button", { name: /Take/ });
    expect(take).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/Reason/), "Refunded after payout");
    await user.click(take);
    await waitFor(() =>
      expect(calls.find((c) => c.method === "POST")).toMatchObject({ path: "/v1/platform/marketing/influencers/i1/wallet/adjustments", body: { amountMinor: -7_401, note: "Refunded after payout" } }),
    );
  });

  it("the referrals tab shows each app's funnel", async () => {
    const funnel = (app: string, paid: number) => ({ app, clicks: 40, installs: 9, linkOpens: 2, signIns: 5, couponsApplied: 3, checkouts: 3, paid, refunded: 0, revenueMinor: paid * 34_930 });
    answer = () => ok({ funnel: [funnel("ALL", 3), funnel("IQ", 2), funnel("LABH", 1)], events: [] });
    renderWithProviders(<ReferralsTab influencer={record()} />);
    const row = (await screen.findByText("Paid")).closest("tr")!;
    expect(within(row).getAllByRole("cell").map((c) => c.textContent)).toEqual([expect.stringContaining("Paid"), "3", "2", "1"]);
    expect(screen.getByRole("columnheader", { name: "Labh IQ POS" })).toBeInTheDocument();
    expect(calls[0]).toMatchObject({ path: "/v1/platform/marketing/influencers/i1/referrals" });
  });
});
