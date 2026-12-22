import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  _queuedForTests,
  deviceOf,
  errorCodeOf,
  errorFields,
  flush,
  hash16,
  initTracker,
  noteFailure,
  pageReady,
  READY_CAP_MS,
  routeTemplate,
  scrub,
  stopTracker,
  trackError,
  trackErrorToast,
  trackFailure,
  trackJsError,
  trackScreen,
} from "../tracker";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const sent: Array<{ url: string; body: Record<string, unknown> }> = [];
let clock = 0;

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

/** Move the page clock (performance.now) and the timers together. */
function advance(ms: number) {
  clock += ms;
  vi.advanceTimersByTime(ms);
}

beforeEach(() => {
  sent.length = 0;
  clock = 1_000;
  vi.useFakeTimers();
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  document.body.innerHTML = "";
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  Object.defineProperty(navigator, "sendBeacon", {
    configurable: true,
    value: vi.fn((url: string, blob: Blob) => {
      void blob.text().then((text) => sent.push({ url, body: JSON.parse(text) }));
      return true;
    }),
  });
  window.sessionStorage.clear();
  window.localStorage.clear();
  initTracker({
    app: "petty_cash",
    accountsApiUrl: "http://localhost:8000/",
    appVersion: "abc123def456",
    getToken: () => "tok",
    getEntityId: () => null,
  });
});

afterEach(() => {
  stopTracker();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

async function sentEvents() {
  flush();
  await vi.waitFor(() => Promise.resolve());
  vi.useRealTimers();
  await new Promise((r) => setTimeout(r, 0));
  vi.useFakeTimers();
  return sent.flatMap((s) => s.body.events as Array<Record<string, unknown>>);
}

const queued = (type: string) => _queuedForTests().filter((e) => e.type === type);

describe("routeTemplate", () => {
  it("puts each param back as [key] and drops the query", () => {
    expect(
      routeTemplate(
        "/entity/1a2b3c4d/vine-caf%C3%A9/petty-cash/reports/new/expense?transaction_date=2026-12-22",
        { ref: "1a2b3c4d", slug: "vine-café" },
      ),
    ).toBe("/entity/[ref]/[slug]/petty-cash/reports/new/expense");
  });

  it("reads a catch-all as [...key]", () => {
    expect(routeTemplate("/share/abc/def/ghi", { path: ["abc", "def", "ghi"] })).toBe(
      "/share/[...path]",
    );
  });

  it("never lets an unexpected segment through", () => {
    expect(routeTemplate("/entity/someone@example.com/x", {})).toBe("/entity/[x]/x");
    expect(routeTemplate("/", {})).toBe("/");
  });
});

describe("page views", () => {
  it("the first page's load time runs from the navigation until no loading marker is left", () => {
    document.body.innerHTML = "<span data-loading></span>";
    trackScreen("/dashboard");
    advance(700);
    expect(queued("page_view")).toEqual([]);
    document.body.innerHTML = "<p>ready</p>";
    advance(300);
    const [view] = queued("page_view");
    // From the navigation (performance.now() = 0) to ready: about 2 s on this clock.
    expect(view).toMatchObject({ screen: "/dashboard", module: undefined });
    expect(view.duration_ms).toBeGreaterThanOrEqual(1_700);
    expect(view.duration_ms).toBeLessThanOrEqual(2_000);
    expect(view.from_screen).toBeUndefined();
    expect(view.props).toBeUndefined();
  });

  it("a later page counts from the route change and names the page it came from", () => {
    trackScreen("/dashboard");
    advance(500);
    trackScreen("/reports/[id]");
    document.body.innerHTML = '<div aria-busy="true"></div>';
    advance(1_200);
    document.body.innerHTML = "";
    advance(200);
    const views = queued("page_view");
    expect(views[1]).toMatchObject({ screen: "/reports/[id]", from_screen: "/dashboard" });
    expect(views[1].duration_ms).toBeGreaterThanOrEqual(1_200);
    expect(views[1].duration_ms).toBeLessThanOrEqual(1_400);
  });

  it("a busy button is not the page loading", () => {
    document.body.innerHTML = '<button aria-busy="true">Saving…</button>';
    trackScreen("/a");
    advance(300);
    expect(queued("page_view")).toHaveLength(1);
  });

  it("a page never ready is sent incomplete after 30 s", async () => {
    document.body.innerHTML = "<span data-loading></span>";
    trackScreen("/stuck");
    advance(READY_CAP_MS + 200);
    // The 15 s flush has sent it by now: read it off the beacon.
    const view = (await sentEvents()).find((e) => e.type === "page_view");
    expect(view?.props).toEqual({ incomplete: true });
  });

  it("a page left before it was ready is sent incomplete, then its leave", () => {
    document.body.innerHTML = "<span data-loading></span>";
    trackScreen("/a");
    advance(400);
    trackScreen("/b");
    expect(queued("page_view")[0]).toMatchObject({ screen: "/a", props: { incomplete: true } });
    expect(queued("page_leave")[0]).toMatchObject({ screen: "/a" });
  });

  it("pageReady ends the load time at once", () => {
    document.body.innerHTML = "<span data-loading></span>";
    trackScreen("/a");
    advance(50);
    pageReady();
    expect(queued("page_view")).toHaveLength(1);
  });

  it("a leave counts only the time the tab was visible", () => {
    trackScreen("/a");
    advance(2_000);
    setVisibility("hidden");
    advance(60_000);
    setVisibility("visible");
    advance(1_000);
    trackScreen("/b");
    const [leave] = queued("page_leave");
    expect(leave).toMatchObject({ screen: "/a", duration_ms: 3_000 });
  });

  it("the same route again is not a new page", () => {
    trackScreen("/a");
    trackScreen("/a");
    advance(300);
    expect(queued("page_view")).toHaveLength(1);
  });

  it("a batch carries the tab, the browser and the build, and no address", async () => {
    trackScreen("/entities");
    advance(300);
    const [view] = await sentEvents();
    expect(view).toMatchObject({ type: "page_view", screen: "/entities" });
    expect(view.id).toMatch(UUID);
    const body = sent[0].body;
    expect(sent[0].url).toBe("http://localhost:8000/api/v1/ui-events");
    expect(body).toMatchObject({
      v: 1,
      app: "petty_cash",
      app_version: "abc123def456",
      token: "tok",
    });
    expect(body.session_id).toMatch(UUID);
    expect(body.anonymous_id).toMatch(UUID);
  });
});

describe("errors", () => {
  it("an error shown leaves at once with its code and the call's request id", async () => {
    trackScreen("/a");
    const call = "3f2b8c1e-8a4d-4b6e-9c2a-1d2e3f4a5b6c";
    trackError("XERO_TIMEOUT", { requestId: call });
    expect(navigator.sendBeacon).toHaveBeenCalled();
    const events = await sentEvents();
    expect(events.find((e) => e.type === "error_shown")).toMatchObject({
      error_code: "XERO_TIMEOUT",
      request_id: call,
      screen: "/a",
    });
  });

  it("words are never a code, and a bad request id is dropped", async () => {
    trackError("Couldn't reach Xero", { requestId: "not-a-uuid" });
    expect(_queuedForTests()).toEqual([]); // sent at once
    const shown = (await sentEvents()).find((e) => e.type === "error_shown");
    expect(shown).toMatchObject({ error_code: "unspecified" });
    expect(shown?.request_id).toBeUndefined();
  });

  it("a failed call is named by the body's code, else its status, else NETWORK", () => {
    expect(errorCodeOf({ status: 502, body: { code: "XERO_TIMEOUT" } })).toBe("XERO_TIMEOUT");
    expect(errorCodeOf({ status: 409, body: { error: "Already there." } })).toBe("HTTP_409");
    expect(errorCodeOf(new TypeError("Failed to fetch"))).toBe("NETWORK");
    expect(errorCodeOf("??")).toBe("unspecified");
    trackFailure({ status: 500, body: null, requestId: "3f2b8c1e-8a4d-4b6e-9c2a-1d2e3f4a5b6c" });
  });

  it("a browser error is its class, place, stack hash and scrubbed message, with where it was caught", async () => {
    trackScreen("/a");
    const error = new TypeError("Cannot read 'Wellcome HKD 120.50' of anna@shop.hk\nmore");
    error.stack = [
      "TypeError: Cannot read 'Wellcome HKD 120.50' of anna@shop.hk",
      "    at saveReport (https://pettycash.dailyminty.com/_next/static/chunks/app/page-1a2b3c4d.js:1:2345)",
      "    at onClick (https://pettycash.dailyminty.com/_next/static/chunks/main-9f8e7d6c.js:3:10)",
    ].join("\n");
    trackJsError(error, "boundary");
    const js = (await sentEvents()).find((e) => e.type === "js_error");
    expect(js).toMatchObject({
      error_class: "TypeError",
      error_location: "/_next/static/chunks/app/page-1a2b3c4d.js:1",
      error_message: "Cannot read <value> of <email>",
      props: { source: "boundary" },
    });
    expect(js?.stack_hash).toMatch(/^[0-9a-f]{16}$/);
    expect(JSON.stringify(js)).not.toContain("Wellcome");
  });

  it("an error's group is its top frames, not how the work happened to be scheduled", () => {
    const top = [
      "Crash",
      "renderWithHooks",
      "updateFunctionComponent",
      "beginWork",
      "performUnitOfWork",
    ];
    const withBottom = (...bottom: string[]) => {
      const e = new Error("x");
      e.stack = [
        "Error: x",
        ...[...top, ...bottom].map((fn) => `    at ${fn} (https://a.b/c.js:1:2)`),
      ].join("\n");
      return errorFields(e).stack_hash;
    };
    expect(withBottom("performWorkOnRootViaSchedulerTask")).toBe(
      withBottom("performSyncWorkOnRoot"),
    );
  });

  it("the same error after a deploy keeps its group; another function is another group", () => {
    const at = (fn: string, chunk: string) => {
      const e = new Error("x");
      e.stack = `Error: x\n    at ${fn} (https://a.b/_next/static/chunks/${chunk}.js:1:2)`;
      return errorFields(e).stack_hash;
    };
    expect(at("saveReport", "page-1a2b3c4d")).toBe(at("saveReport", "page-5e6f7a8b"));
    expect(at("saveReport", "page-1a2b3c4d")).not.toBe(at("loadReport", "page-1a2b3c4d"));
  });

  it("an error toast names the call that failed just before it, else toast_error", async () => {
    const call = "3f2b8c1e-8a4d-4b6e-9c2a-1d2e3f4a5b6c";
    noteFailure({ status: 502, body: { code: "XERO_TIMEOUT" }, requestId: call });
    trackErrorToast();
    noteFailure({ status: 500, body: null });
    advance(3_500);
    trackErrorToast();
    trackErrorToast();
    const shown = (await sentEvents()).filter((e) => e.type === "error_shown");
    expect(shown.map((e) => [e.error_code, e.request_id])).toEqual([
      ["XERO_TIMEOUT", call],
      ["toast_error", undefined],
      ["toast_error", undefined],
    ]);
  });

  it("a crash before the tracker started is still sent, named after its page", async () => {
    stopTracker();
    trackJsError(new TypeError("first render"), "boundary");
    trackError("field_invalid");
    expect(navigator.sendBeacon).not.toHaveBeenCalled();
    initTracker({ app: "petty_cash", accountsApiUrl: "http://localhost:8000" });
    trackScreen("/reports/[reportId]");
    await Promise.resolve();
    const events = await sentEvents();
    expect(events.filter((e) => e.type !== "page_view").map((e) => [e.type, e.screen])).toEqual([
      ["js_error", "/reports/[reportId]"],
      ["error_shown", "/reports/[reportId]"],
    ]);
  });

  it("window errors and unhandled rejections are caught, at most 20 a page", () => {
    const spy = vi.mocked(navigator.sendBeacon);
    window.dispatchEvent(new ErrorEvent("error", { error: new RangeError("x") }));
    const rejection = new Event("unhandledrejection") as PromiseRejectionEvent;
    Object.defineProperty(rejection, "reason", { value: new Error("y") });
    window.dispatchEvent(rejection);
    for (let i = 0; i < 30; i++) trackJsError(new Error(`z${i}`), "window");
    expect(spy).toHaveBeenCalledTimes(20);
  });
});

describe("helpers", () => {
  it("scrubs like the servers do", () => {
    expect(scrub("Xero returned 429 for tenant 7c7fa1d7-abad-4033-92be-7828735585b4")).toBe(
      "Xero returned <n> for tenant <uuid>",
    );
    expect(scrub("see https://x.y/z?a=1 token abcdefghij0123456789xyz")).toBe(
      "see <url> token <token>",
    );
    expect(scrub("   ")).toBeUndefined();
    expect(scrub("a".repeat(400))).toHaveLength(300);
  });

  it("hashes to 16 hex digits and devices by width", () => {
    expect(hash16("abc")).toMatch(/^[0-9a-f]{16}$/);
    expect([deviceOf(360), deviceOf(800), deviceOf(1440)]).toEqual(["mobile", "tablet", "desktop"]);
  });
});
