// App downloads (pos-backend D78): the list, sending an APK with its progress, the server's refusals,
// the question before a file that would leave phones stuck, and taking a file off the website.

import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createEvent, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AppDownloadsPage from "@/app/(app)/app-downloads/page";
import type { AppRelease } from "@/lib/api/types";
import { androidText, fileProblem } from "@/lib/app-releases";
import { actionText } from "@/lib/admin-actions";
import { fileSize } from "@/lib/format";
import { activeNavItem, itemsFor } from "@/lib/nav";
import { jsonOk, renderWithProviders } from "./utils";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/app-downloads",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

const release = (over: Partial<AppRelease> = {}): AppRelease => ({
  id: "r1",
  app: "IQ",
  appName: "EatInsta POS IQ",
  versionName: "1.0.0",
  versionCode: 5,
  minSdk: 24,
  abis: ["arm64-v8a", "armeabi-v7a"],
  bytes: 90_600_000,
  testKey: false,
  status: "LIVE",
  url: "https://api.eatinsta.test/media/app-releases/public/iq/abc/EatInsta-POS-IQ-1.0.0.apk",
  uploadedBy: "Asha Rao",
  uploadedAt: "2026-12-23T06:00:00.000Z",
  liveAt: "2026-12-23T06:00:00.000Z",
  ...over,
});
const OLDER = { code: "OLDER", text: "It is older than 1.1.0 (6) on the website now. Phones that have that version will not install it." };

/** The browser's upload, driven by the test: how far it is, and what the server answers. */
class FakeXhr {
  static all: FakeXhr[] = [];
  upload: { onprogress?: (e: { loaded: number }) => void } = {};
  headers: Record<string, string> = {};
  sent?: unknown;
  aborted = false;
  status = 0;
  statusText = "";
  responseText = "";
  method?: string;
  url?: string;
  onload?: () => void;
  onerror?: () => void;
  onabort?: () => void;
  open(method: string, url: string) {
    Object.assign(this, { method, url });
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: unknown) {
    this.sent = body;
    FakeXhr.all.push(this);
  }
  abort() {
    this.aborted = true;
    this.onabort?.();
  }
  answer(status: number, body: object) {
    this.status = status;
    this.responseText = JSON.stringify(body);
    this.onload?.();
  }
}

interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  body?: unknown;
  token: string | null;
}
let calls: Call[];
let answers: Record<string, (c: Call) => Response>;
const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path === path);
const fail = (status: number, body: object) => new Response(JSON.stringify({ success: false, ...body }), { status, headers: { "content-type": "application/json" } });
const page = (items: AppRelease[]) => jsonOk({ items, total: items.length, page: 1, limit: 50 });

beforeEach(() => {
  window.sessionStorage.clear();
  window.sessionStorage.setItem("eia.accessToken", "access-1");
  FakeXhr.all = [];
  calls = [];
  answers = { "GET /v1/platform/app-releases": () => page([release()]) };
  vi.stubGlobal("XMLHttpRequest", FakeXhr);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const u = new URL(url);
      const headers = new Headers(init.headers);
      const call: Call = {
        method: init.method ?? "GET",
        path: u.pathname,
        query: u.searchParams,
        body: init.body ? JSON.parse(String(init.body)) : undefined,
        token: headers.get("authorization"),
      };
      calls.push(call);
      return answers[`${call.method} ${call.path}`]?.(call) ?? jsonOk({});
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const apk = (name = "app-release.apk", size = 4_000_000) => {
  const file = new File(["PK"], name);
  Object.defineProperty(file, "size", { value: size });
  return file;
};
/** Opens the window and chooses a file; the accept filter is left to the server and to fileProblem. */
async function chooseFile(file: File) {
  const user = userEvent.setup({ applyAccept: false });
  renderWithProviders(<AppDownloadsPage />);
  await user.click(await screen.findByRole("button", { name: "Upload APK" }));
  const dialog = await screen.findByRole("dialog", { name: "Upload APK" });
  await user.upload(within(dialog).getByLabelText(/App file/), file);
  return { user, dialog };
}
async function startUpload(file = apk()) {
  const { user, dialog } = await chooseFile(file);
  await user.click(within(dialog).getByRole("button", { name: "Upload" }));
  await waitFor(() => expect(FakeXhr.all).toHaveLength(1));
  return { user, dialog, xhr: FakeXhr.all[0]!, file };
}

describe("App downloads", () => {
  it("lists what each file is, and says which one is on the website", async () => {
    const user = userEvent.setup();
    answers["GET /v1/platform/app-releases"] = () =>
      page([
        release(),
        release({ id: "r2", versionName: "0.9.0", versionCode: 4, status: "KEPT", testKey: true }),
        release({ id: "r3", versionName: "0.8.0", versionCode: 3, status: "REMOVED", url: null }),
      ]);
    renderWithProviders(<AppDownloadsPage />);
    // The first page loads as grey rows, not as a blank.
    expect(screen.getByRole("status", { name: "Loading app downloads…" })).toBeInTheDocument();
    await screen.findByText("1.0.0");
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.map((r) => within(r).getAllByRole("cell").map((c) => c.textContent).slice(0, 5))).toEqual([
      ["EatInsta POS IQ", "1.0.0Build 5 · Android 7 or later", "86.4 MB", expect.stringContaining("Asha Rao"), "On the website"],
      ["EatInsta POS IQ", "0.9.0Build 4 · Android 7 or laterDevelopment key", "86.4 MB", expect.anything(), "Not on the website"],
      ["EatInsta POS IQ", "0.8.0Build 3 · Android 7 or later", "86.4 MB", expect.anything(), "File deleted"],
    ]);
    // Nothing can be done with a file that is gone.
    expect(within(rows[2]!).queryByRole("button")).toBeNull();

    await user.click(within(rows[0]!).getByRole("button", { name: "Actions for EatInsta POS IQ 1.0.0" }));
    expect((await screen.findAllByRole("menuitem")).map((m) => m.textContent)).toEqual([" Download file", " Copy download link", " Take off the website"]);
    expect(screen.getByRole("menuitem", { name: "Download file" })).toHaveAttribute("href", release().url);
  });

  it("copies the link that always gives the newest file", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    renderWithProviders(<AppDownloadsPage />);
    await user.click(await screen.findByRole("button", { name: "Actions for EatInsta POS IQ 1.0.0" }));
    await user.click(await screen.findByRole("menuitem", { name: "Copy download link" }));
    expect(writeText).toHaveBeenCalledWith("https://business.eatinsta.com/download/eatinsta-pos-iq");
  });

  it("filters by app on the server, and says what to do when there is nothing", async () => {
    answers["GET /v1/platform/app-releases"] = (c) => (c.query.get("app") === "LABH" ? page([]) : page([release()]));
    const user = userEvent.setup();
    renderWithProviders(<AppDownloadsPage />);
    await screen.findByText("1.0.0");
    await user.click(screen.getByRole("button", { name: /^Filters/ }));
    await user.click(await screen.findByRole("tab", { name: "Labh IQ POS" }));
    expect(await screen.findByText("No Labh IQ POS file yet")).toBeInTheDocument();
    expect(calls.at(-1)!.query.get("app")).toBe("LABH");
  });

  it("sends the chosen file itself, shows how far it is, and says when it is on the website", async () => {
    const { xhr, file, dialog } = await startUpload();
    expect([xhr.method, new URL(xhr.url!).pathname, xhr.sent]).toEqual(["POST", "/v1/platform/app-releases", file]);
    expect(xhr.headers).toMatchObject({ authorization: "Bearer access-1", "content-type": "application/vnd.android.package-archive" });

    act(() => xhr.upload.onprogress!({ loaded: 1_000_000 }));
    expect(within(dialog).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "25");
    expect(within(dialog).getByText("25% · 977 KB of 3.8 MB")).toBeInTheDocument();
    act(() => xhr.upload.onprogress!({ loaded: 4_000_000 }));
    expect(within(dialog).getByText("Checking the file…")).toBeInTheDocument();

    const lists = sent("GET", "/v1/platform/app-releases").length;
    act(() => xhr.answer(201, { success: true, data: { release: release(), warnings: [] } }));
    expect(await screen.findByText("EatInsta POS IQ 1.0.0 is on the website")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sent("GET", "/v1/platform/app-releases").length).toBeGreaterThan(lists);
  });

  it("renews a session that ran out before it sends the file, not after", async () => {
    answers["GET /v1/platform/me"] = (c) => (c.token === "Bearer access-2" ? jsonOk({}) : fail(401, { code: "TOKEN_INVALID", message: "Expired" }));
    answers["POST /v1/auth/refresh"] = () => jsonOk({ accessToken: "access-2", tenantId: "t1" });
    const { xhr } = await startUpload();
    expect(xhr.headers.authorization).toBe("Bearer access-2");
  });

  it("keeps the window open with the server's reason when a file is refused", async () => {
    const { user, dialog, xhr } = await startUpload();
    const message = "This is a test build (debug or profile). Upload the release build.";
    act(() => xhr.answer(422, { success: false, code: "VALIDATION_FAILED", message, details: { reason: "TEST_BUILD" } }));
    expect(await within(dialog).findByText(message)).toBeInTheDocument();
    // The next file starts afresh.
    await user.upload(within(dialog).getByLabelText(/App file/), apk("next.apk"));
    expect(within(dialog).queryByText(message)).toBeNull();
    expect(within(dialog).getByRole("button", { name: "Upload" })).toBeEnabled();
  });

  it("says so when the connection is lost, and can try again", async () => {
    const { user, dialog, xhr } = await startUpload();
    act(() => xhr.onerror!());
    expect(await within(dialog).findByText("The connection was lost during the upload. Please try again.")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Upload" }));
    await waitFor(() => expect(FakeXhr.all).toHaveLength(2));
  });

  it("asks for the file again when it was built again meanwhile", async () => {
    const file = apk();
    file.slice = () => ({ arrayBuffer: () => Promise.reject(new DOMException("changed", "NotReadableError")) }) as unknown as Blob;
    const { user, dialog } = await chooseFile(file);
    await user.click(within(dialog).getByRole("button", { name: "Upload" }));
    expect(await within(dialog).findByText("This file has changed since you chose it. Choose it again.")).toBeInTheDocument();
    expect(FakeXhr.all).toHaveLength(0);
  });

  it("offers no Cancel once the server has the whole file", async () => {
    const { dialog, xhr } = await startUpload();
    // Keyboard users stay in the window: the next Tab from here is Cancel.
    expect(within(dialog).getByRole("progressbar")).toHaveFocus();
    act(() => xhr.upload.onprogress!({ loaded: 3_999_999 }));
    expect(within(dialog).getByRole("button", { name: "Cancel upload" })).toBeEnabled();
    act(() => xhr.upload.onprogress!({ loaded: 4_000_000 }));
    expect(within(dialog).getByRole("button", { name: "Cancel upload" })).toBeDisabled();
    act(() => xhr.onerror!());
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeEnabled());
  });

  it("asks before the tab is closed on a running upload, and says so when the page is left", async () => {
    const leave = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
    const user = userEvent.setup({ applyAccept: false });
    const { unmount } = renderWithProviders(<AppDownloadsPage />);
    await user.click(await screen.findByRole("button", { name: "Upload APK" }));
    await user.upload(screen.getByLabelText(/App file/), apk());
    expect(leave()).toBe(false);
    await user.click(screen.getByRole("button", { name: "Upload" }));
    await waitFor(() => expect(FakeXhr.all).toHaveLength(1));
    expect(leave()).toBe(true);
    unmount();
    expect(FakeXhr.all[0]!.aborted).toBe(true);
    expect(leave()).toBe(false);
  });

  it("takes a file dropped anywhere on the page, and none while it is sending", async () => {
    const drop = (name: string) => {
      const event = createEvent.drop(document.body, { dataTransfer: { files: [apk(name)] } });
      fireEvent(document.body, event);
      return event.defaultPrevented; // else the browser opens the file
    };
    const { user, dialog } = await chooseFile(apk("first.apk"));
    expect(drop("second.apk")).toBe(true);
    expect(within(dialog).getByText("second.apk")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Upload" }));
    await waitFor(() => expect(FakeXhr.all).toHaveLength(1));
    expect(drop("third.apk")).toBe(true);
    expect(within(dialog).getByText("second.apk")).toBeInTheDocument();
  });

  it("does not lose a running upload to a stray key, and stops it on Cancel", async () => {
    const { user, dialog, xhr } = await startUpload();
    await user.keyboard("{Escape}");
    expect(dialog).toBeInTheDocument();
    expect(xhr.aborted).toBe(false);
    const lists = sent("GET", "/v1/platform/app-releases").length;
    await user.click(within(dialog).getByRole("button", { name: "Cancel upload" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(xhr.aborted).toBe(true);
    expect((await screen.findAllByText("The upload was stopped")).length).toBeGreaterThan(0);
    // The server may have had the whole file by then.
    await waitFor(() => expect(sent("GET", "/v1/platform/app-releases").length).toBeGreaterThan(lists));
  });

  it("does not send what cannot be an app file", async () => {
    const { dialog } = await chooseFile(apk("app-release.aab"));
    expect(within(dialog).getByText(/This is an app bundle/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Upload" })).toBeDisabled();
    expect(FakeXhr.all).toHaveLength(0);
    expect(fileProblem(apk("photo.png"))).toBe("Choose an Android app file (.apk).");
    expect(fileProblem(apk("App.APK"))).toBeNull();
    expect(fileProblem(apk("a.apk", 0))).toBe("This file is empty.");
    expect(fileProblem(apk("a.apk", 250 * 1024 * 1024))).toBeNull();
    expect(fileProblem(apk("a.apk", 250 * 1024 * 1024 + 1))).toBe("This file is over 250 MB. Choose the release build.");
  });

  it("asks before a file that would leave phones stuck goes on the website", async () => {
    answers["POST /v1/platform/app-releases/r2/publish"] = () => jsonOk(release({ id: "r2", versionName: "0.9.0" }));
    const { user, xhr } = await startUpload();
    act(() => xhr.answer(201, { success: true, data: { release: release({ id: "r2", versionName: "0.9.0", status: "KEPT" }), warnings: [OLDER] } }));
    const question = await screen.findByRole("dialog", { name: "Put EatInsta POS IQ 0.9.0 on the website?" });
    expect(within(question).getByText(OLDER.text)).toBeInTheDocument();
    expect(screen.queryByText("EatInsta POS IQ 0.9.0 is on the website")).toBeNull();
    await user.click(within(question).getByRole("button", { name: "Put it on anyway" }));
    expect(await screen.findByText("EatInsta POS IQ 0.9.0 is on the website")).toBeInTheDocument();
    expect(sent("POST", "/v1/platform/app-releases/r2/publish").map((c) => c.body)).toEqual([{ acceptWarnings: true }]);
  });

  it("puts an earlier file back from its menu, asking when the server does", async () => {
    answers["GET /v1/platform/app-releases"] = () => page([release({ id: "r2", versionName: "0.9.0", status: "KEPT" })]);
    answers["POST /v1/platform/app-releases/r2/publish"] = (c) =>
      (c.body as { acceptWarnings: boolean }).acceptWarnings
        ? jsonOk(release({ id: "r2", versionName: "0.9.0" }))
        : fail(409, { code: "CONFLICT", message: "Check this first", details: { reason: "CHECK_FIRST", warnings: [OLDER] } });
    const user = userEvent.setup();
    renderWithProviders(<AppDownloadsPage />);
    await user.click(await screen.findByRole("button", { name: "Actions for EatInsta POS IQ 0.9.0" }));
    await user.click(await screen.findByRole("menuitem", { name: "Put on the website" }));
    const question = await screen.findByRole("dialog", { name: "Put EatInsta POS IQ 0.9.0 on the website?" });
    expect(screen.queryByText("Check this first")).toBeNull();
    await user.click(within(question).getByRole("button", { name: "Put it on anyway" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sent("POST", "/v1/platform/app-releases/r2/publish").map((c) => c.body)).toEqual([{ acceptWarnings: false }, { acceptWarnings: true }]);
  });

  it("answers for every file when two are put on at once, and shows which one is being worked on", async () => {
    let first!: (r: Response) => void;
    answers["GET /v1/platform/app-releases"] = () =>
      page([release({ id: "r2", versionName: "0.9.0", status: "KEPT" }), release({ id: "l1", app: "LABH", appName: "Labh IQ POS", status: "KEPT" })]);
    answers["POST /v1/platform/app-releases/r2/publish"] = () => new Promise<Response>((resolve) => (first = resolve)) as unknown as Response;
    answers["POST /v1/platform/app-releases/l1/publish"] = () => fail(409, { code: "CONFLICT", message: "This file was deleted to make room. Upload it again.", details: { reason: "FILE_REMOVED" } });
    const user = userEvent.setup();
    renderWithProviders(<AppDownloadsPage />);
    const putOn = async (name: string) => {
      await user.click(await screen.findByRole("button", { name: `Actions for ${name}` }));
      await user.click(await screen.findByRole("menuitem", { name: "Put on the website" }));
    };
    await putOn("EatInsta POS IQ 0.9.0");
    expect(within(screen.getByRole("row", { name: /0\.9\.0/ })).getByText("Putting it on…")).toBeInTheDocument();
    const lists = sent("GET", "/v1/platform/app-releases").length;
    await putOn("Labh IQ POS 1.0.0");
    expect(await screen.findByText("This file was deleted to make room. Upload it again.")).toBeInTheDocument();
    // The list was behind.
    await waitFor(() => expect(sent("GET", "/v1/platform/app-releases").length).toBeGreaterThan(lists));
    first(fail(409, { code: "CONFLICT", message: "Check this first", details: { reason: "CHECK_FIRST", warnings: [OLDER] } }));
    expect(await screen.findByRole("dialog", { name: "Put EatInsta POS IQ 0.9.0 on the website?" })).toBeInTheDocument();
  });

  it("keeps a file's question open when another file gets there after it", async () => {
    let second!: (r: Response) => void;
    answers["GET /v1/platform/app-releases"] = () =>
      page([release({ id: "r2", versionName: "0.9.0", status: "KEPT" }), release({ id: "l1", app: "LABH", appName: "Labh IQ POS", status: "KEPT" })]);
    answers["POST /v1/platform/app-releases/r2/publish"] = () => fail(409, { code: "CONFLICT", message: "Check this first", details: { reason: "CHECK_FIRST", warnings: [OLDER] } });
    answers["POST /v1/platform/app-releases/l1/publish"] = () => new Promise<Response>((resolve) => (second = resolve)) as unknown as Response;
    const user = userEvent.setup();
    renderWithProviders(<AppDownloadsPage />);
    for (const name of ["Labh IQ POS 1.0.0", "EatInsta POS IQ 0.9.0"]) {
      await user.click(await screen.findByRole("button", { name: `Actions for ${name}` }));
      await user.click(await screen.findByRole("menuitem", { name: "Put on the website" }));
    }
    const question = await screen.findByRole("dialog", { name: "Put EatInsta POS IQ 0.9.0 on the website?" });
    second(jsonOk(release({ id: "l1", app: "LABH", appName: "Labh IQ POS" })));
    expect((await screen.findAllByText("Labh IQ POS 1.0.0 is on the website")).length).toBeGreaterThan(0);
    expect(question).toBeInTheDocument();
  });

  it("takes a file off the website only after a yes", async () => {
    answers["POST /v1/platform/app-releases/r1/withdraw"] = () => jsonOk(release({ status: "KEPT" }));
    const user = userEvent.setup();
    renderWithProviders(<AppDownloadsPage />);
    await user.click(await screen.findByRole("button", { name: "Actions for EatInsta POS IQ 1.0.0" }));
    await user.click(await screen.findByRole("menuitem", { name: "Take off the website" }));
    const question = await screen.findByRole("dialog", { name: "Take EatInsta POS IQ 1.0.0 off the website?" });
    expect(sent("POST", "/v1/platform/app-releases/r1/withdraw")).toHaveLength(0);
    await user.click(within(question).getByRole("button", { name: "Take it off" }));
    expect(await screen.findByText("EatInsta POS IQ 1.0.0 is off the website")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("is one section of the menu, for admins whose role has it, and reads well in the audit trail", () => {
    expect(itemsFor(["apps"]).map((n) => [n.href, n.label])).toEqual([["/app-downloads", "App downloads"]]);
    expect(activeNavItem("/app-downloads")).toMatchObject({ capability: "apps" });
    for (const what of ["upload", "publish", "withdraw"]) expect(actionText(`app-release.${what}`)).toMatch(/app file/);
    expect([androidText(24), androidText(32), androidText(99)]).toEqual(["Android 7 or later", "Android 12L or later", "Android API 99 or later"]);
    expect([fileSize(null), fileSize(10), fileSize(1024 * 1024)]).toEqual(["—", "1 KB", "1.0 MB"]);
  });
});
