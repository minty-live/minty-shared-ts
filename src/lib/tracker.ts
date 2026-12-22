/**
 * Page and error tracking (the user, 2026-12-22; scope of 2026-12-22: page changes and errors
 * only, no clicks) - into minty-accounts-api's `POST /api/v1/ui-events`, then
 * `pettycashv3.ui_event` (page events 90 days, errors 180), read by the admin console
 * (minty-admin).
 *
 * Events:
 * - `page_view`: a route opened. `duration_ms` is its LOAD time - from the navigation (the page
 *   load, or the route change) until the page has rendered with its data: no `[data-loading]` and
 *   no `[aria-busy="true"]` left on the page (the shared `Skeleton` carries `data-loading`; an
 *   app's own spinner should too). Not ready within 30 s, or left first: sent anyway with
 *   `props.incomplete`. `from_screen` is the previous route's template.
 * - `page_leave`: the route closed (another route, or the tab hidden for good); `duration_ms` is
 *   the time it was visible.
 * - `error_shown`: an error pop-up, banner or field message the person saw - its code or key
 *   (`XERO_TIMEOUT`, `HTTP_502`), never its words; with the failed call's `request_id`.
 * - `js_error`: `window.onerror`, an unhandled rejection or a React error boundary (`source`):
 *   the error's class, its location (file:line), a hash of its stack, and its message scrubbed
 *   (first line; numbers, emails, UUIDs, URLs and quoted values replaced; 300 characters).
 *
 * **Never sent**: amounts, names, notes, supplier or file names, bank details, anything typed, a
 * real URL (screens are route TEMPLATES), an error's words unscrubbed. No screen recording.
 *
 * **Never in the way**: page events queue in memory and leave in `navigator.sendBeacon` batches
 * (every 15 s, and when the page is hidden); errors leave at once. Nothing is awaited, nothing is
 * retried: a send that fails is dropped. Every hook here swallows its own errors.
 *
 * Ids: `anonymous_id` per browser (localStorage, kept across sign-in so a sign-up visit joins the
 * person who signs up), `session_id` per tab (sessionStorage), a fresh `client_event_id` per event
 * (the server drops a retried one). Who and which company are the server's to say: the app's
 * bearer (`getToken`) and the hub's company (`getEntityId`) ride along and are verified there.
 */

export type TrackerApp = "petty_cash" | "payment_request" | "minty_web" | "onboarding" | "www";
export type Module = "PETTY_CASH" | "PAYMENT_REQUEST";
/** Where a browser error was caught (`props.source`). */
export type ErrorSource = "window" | "promise" | "boundary";

export type TrackerConfig = {
  app: TrackerApp;
  /** accounts-api's base URL (each app's `ACCOUNTS_API_URL`). */
  accountsApiUrl: string;
  /** The build (`APP_VERSION`: the commit, 12 characters). */
  appVersion?: string;
  /** The app's current bearer, if signed in. */
  getToken?: () => string | null | undefined;
  /** The company the page is about, if any (verified by the server). */
  getEntityId?: () => string | null | undefined;
};

const CODE = /^[A-Za-z][A-Za-z0-9_.:#-]{0,63}$/;
const CLASS = /^[A-Za-z_$][A-Za-z0-9_$.]{0,79}$/;
const SEGMENT = /^[A-Za-z0-9_\-.[\]]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const FLUSH_MS = 15_000;
export const MAX_BATCH = 50;
/** A page not ready by then is sent with `props.incomplete`. */
export const READY_CAP_MS = 30_000;
/** How often the page is checked for readiness, and for how many checks it must stay ready. */
const READY_POLL_MS = 100;
const READY_STABLE_CHECKS = 2;
const MAX_QUEUE = 500;
const MAX_JS_ERRORS = 20;
const MAX_MS = 3_600_000;
const ANON_KEY = "minty_anon_id";
const TAB_KEY = "minty_tab_session";
export const ENDPOINT = "/api/v1/ui-events";
/** What marks a region still loading (a button busy with its own action is not the page loading). */
export const LOADING_SELECTOR =
  '[data-loading]:not([data-loading="false"]),[aria-busy="true"]:not(button)';

type Event = {
  id: string;
  t: number;
  type: "page_view" | "page_leave" | "error_shown" | "js_error";
  screen: string;
  from_screen?: string;
  duration_ms?: number;
  error_code?: string;
  error_class?: string;
  error_location?: string;
  stack_hash?: string;
  error_message?: string;
  request_id?: string;
  module?: Module;
  props?: { incomplete?: true; source?: ErrorSource };
};

type Page = {
  screen: string;
  from: string | undefined;
  module: Module | undefined;
  /** performance.now() when the navigation began. */
  started: number;
  viewSent: boolean;
  leaveSent: boolean;
  visibleMs: number;
  visibleSince: number | null;
  stableChecks: number;
  poll: ReturnType<typeof setInterval> | null;
};

type State = {
  config: TrackerConfig;
  queue: Event[];
  page: Page | null;
  jsErrors: number;
  firstPage: boolean;
  teardown: Array<() => void>;
};

let state: State | null = null;

/**
 * Errors from before the tracker started - a page that crashes on its first render: React runs
 * the error screen's effect before the layout's, so `trackJsError` comes first. Held (at most
 * `MAX_EARLY`) and sent once the tracker has started and named the page.
 */
const MAX_EARLY = 10;
let early: Array<() => void> = [];

function holdUntilStarted(replay: () => void): void {
  if (early.length < MAX_EARLY) early.push(replay);
}

// ---- small helpers (each swallows its own failure) ------------------------------------------------

function safe<A extends unknown[]>(fn: (...args: A) => void): (...args: A) => void {
  return (...args: A) => {
    try {
      fn(...args);
    } catch {
      // Tracking never breaks the page.
    }
  };
}

export function uuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
    return crypto.randomUUID();
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function stored(storage: () => Storage, key: string): string {
  try {
    const s = storage();
    const have = s.getItem(key);
    if (have && UUID.test(have)) return have;
    const made = uuid();
    s.setItem(key, made);
    return made;
  } catch {
    return memoryIds[key] ?? (memoryIds[key] = uuid());
  }
}
const memoryIds: Record<string, string> = {};

export function anonymousId(): string {
  return stored(() => window.localStorage, ANON_KEY);
}

/** This tab's id - also the `X-Minty-Session` header the API clients send. */
export function tabSessionId(): string {
  return stored(() => window.sessionStorage, TAB_KEY);
}

/** desktop / tablet / mobile from the window's width. */
export function deviceOf(width: number): "desktop" | "tablet" | "mobile" {
  return width < 768 ? "mobile" : width < 1024 ? "tablet" : "desktop";
}

function fnv1a(text: string, seed: number): string {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** 16 hex digits: a stack's fingerprint, never its text (two FNV-1a passes). */
export function hash16(text: string): string {
  return fnv1a(text, 0x811c9dc5) + fnv1a(text, 0x01000193 ^ 0x5bd1e995);
}

// ---- what an error may say (the same rules as minty_shared.errorinfo.scrub) ------------------------

const SCRUB: Array<[RegExp, string]> = [
  [/https?:\/\/\S+|www\.\S+/gi, "<url>"],
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "<email>"],
  [/\b[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}\b/gi, "<uuid>"],
  [/'[^']*'|"[^"]*"|`[^`]*`|“[^”]*”|‘[^’]*’/g, "<value>"],
  [/\b(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{20,}\b/g, "<token>"],
  [/\d+(?:[.,:/-]\d+)*/g, "<n>"],
];

/**
 * A message safe to store, or undefined: its first line with URLs, emails, UUIDs, quoted values,
 * long tokens and every number replaced by placeholders, whitespace collapsed, at most 300
 * characters.
 */
export function scrub(message: unknown): string | undefined {
  if (message === null || message === undefined) return undefined;
  const raw = String(message).trim();
  let text = raw ? raw.split(/\r?\n/)[0] : "";
  for (const [pattern, placeholder] of SCRUB) text = text.replace(pattern, placeholder);
  text = text.split(/\s+/).filter(Boolean).join(" ").slice(0, 300);
  return text || undefined;
}

type Frame = { fn: string; file: string; line: string };

/** A stack's frames (Chrome's `at fn (file:line:col)` and Firefox/Safari's `fn@file:line:col`). */
function frames(stack: string): Frame[] {
  const out: Frame[] = [];
  for (const raw of stack.split("\n")) {
    const line = raw.trim();
    const chrome = /^at (?:(.+?) \()?(.+?):(\d+):\d+\)?$/.exec(line);
    const gecko = /^(.*?)@(.+?):(\d+):\d+$/.exec(line);
    const m = chrome ?? gecko;
    if (m) out.push({ fn: (m[1] ?? "").trim(), file: m[2], line: m[3] });
  }
  return out;
}

/** A frame's file as a path: no origin, no query, no hash. */
function pathOf(file: string): string {
  try {
    const u = new URL(file, "http://x.invalid");
    return u.pathname;
  } catch {
    return file.split(/[?#]/)[0];
  }
}

/** A built chunk's name without its content hash (`page-1a2b3c4d.js` -> `page.js`). */
function stableFile(path: string): string {
  const base = path.split("/").pop() ?? path;
  return base.replace(/[-.][0-9a-f]{6,}(?=\.)/gi, "");
}

/** How many of a stack's top frames name its group (`stack_hash`). */
export const HASH_FRAMES = 5;

/** The parts of a `js_error` row: class, location, stack hash and scrubbed message. */
export function errorFields(error: unknown): {
  error_class: string;
  error_location?: string;
  stack_hash: string;
  error_message?: string;
} {
  const raw =
    error && typeof error === "object"
      ? (error as { name?: unknown; stack?: unknown; message?: unknown })
      : { message: error };
  const cls = typeof raw.name === "string" && CLASS.test(raw.name) ? raw.name : "Error";
  const stack = typeof raw.stack === "string" ? raw.stack : "";
  const fs = frames(stack);
  // Grouped by function names (a deploy renames chunks and moves lines); the file's stable name
  // where a frame has none. The top frames only: below them is how React and the browser happened
  // to schedule the work (a first render and its retry differ there), not where it went wrong.
  const key = fs
    .slice(0, HASH_FRAMES)
    .map((f) => f.fn || stableFile(pathOf(f.file)))
    .join("|");
  const top = fs[0];
  const location = top
    ? `${pathOf(top.file)}:${top.line}`.replace(/[^A-Za-z0-9_$.:/\-[\]@]/g, "").slice(-160)
    : undefined;
  return {
    error_class: cls,
    error_location: location || undefined,
    stack_hash: hash16(`${cls}|${key}`),
    error_message: scrub(raw.message),
  };
}

// ---- screens --------------------------------------------------------------------------------------

/**
 * The route TEMPLATE of a page: each param's value back to `[key]`, a catch-all to `[...key]`,
 * no query string; a segment that is neither a param nor plain text reads `[x]`.
 * `/entity/1a2b3c4d/vine-cafe/petty-cash` + `{ref, slug}` -> `/entity/[ref]/[slug]/petty-cash`.
 */
export function routeTemplate(
  pathname: string,
  params: Record<string, string | string[] | undefined> | null | undefined,
): string {
  const path = (pathname || "/").split(/[?#]/)[0];
  const segments = path.split("/").filter(Boolean);
  const decode = (s: string) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  };
  const out: string[] = [];
  const entries = Object.entries(params ?? {});
  for (let i = 0; i < segments.length; i++) {
    const seg = decode(segments[i]);
    const catchAll = entries.find(
      ([, v]) =>
        Array.isArray(v) && v.length > 0 && v.every((p, j) => decode(segments[i + j] ?? "") === p),
    );
    if (catchAll) {
      out.push(`[...${catchAll[0]}]`);
      i += (catchAll[1] as string[]).length - 1;
      continue;
    }
    const single = entries.find(([, v]) => typeof v === "string" && v === seg);
    if (single) out.push(`[${single[0]}]`);
    else out.push(SEGMENT.test(segments[i]) ? segments[i] : "[x]");
  }
  return ("/" + out.join("/")).slice(0, 120);
}

function perfNow(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function ms(value: number): number {
  return Math.max(0, Math.min(MAX_MS, Math.round(value)));
}

function push(event: Omit<Event, "id" | "t" | "screen"> & { screen?: string }): void {
  if (!state) return;
  const screen = event.screen ?? state.page?.screen ?? "/unknown";
  const full = { id: uuid(), t: Date.now(), screen, ...event } as Event;
  if (!full.module && state.page?.module) full.module = state.page.module;
  state.queue.push(full);
  if (state.queue.length > MAX_QUEUE) state.queue.splice(0, state.queue.length - MAX_QUEUE);
}

// ---- sending --------------------------------------------------------------------------------------

/** Send what is queued, in batches of at most 50. A refused or failed send is dropped. */
export const flush = safe(() => {
  if (!state || state.queue.length === 0) return;
  const events = state.queue.splice(0, state.queue.length);
  if (typeof navigator === "undefined" || typeof navigator.sendBeacon !== "function") return;
  const { config } = state;
  const base = {
    v: 1,
    app: config.app,
    session_id: tabSessionId(),
    anonymous_id: anonymousId(),
    app_version: config.appVersion || undefined,
    device: deviceOf(window.innerWidth),
    token: config.getToken?.() || undefined,
    entity_id: config.getEntityId?.() || undefined,
  };
  const url = config.accountsApiUrl.replace(/\/+$/, "") + ENDPOINT;
  for (let i = 0; i < events.length; i += MAX_BATCH) {
    const body = JSON.stringify({
      ...base,
      sent_at: Date.now(),
      events: events.slice(i, i + MAX_BATCH),
    });
    try {
      navigator.sendBeacon(url, new Blob([body], { type: "text/plain" }));
    } catch {
      // dropped
    }
  }
});

// ---- pages ----------------------------------------------------------------------------------------

function loading(): boolean {
  return typeof document !== "undefined" && document.querySelector(LOADING_SELECTOR) !== null;
}

function stopPoll(page: Page): void {
  if (page.poll !== null) clearInterval(page.poll);
  page.poll = null;
}

function sendView(page: Page, incomplete: boolean): void {
  if (page.viewSent) return;
  page.viewSent = true;
  stopPoll(page);
  push({
    type: "page_view",
    screen: page.screen,
    from_screen: page.from,
    duration_ms: ms(perfNow() - page.started),
    module: page.module,
    ...(incomplete ? { props: { incomplete: true as const } } : {}),
  });
}

function visibleMs(page: Page): number {
  const running = page.visibleSince !== null ? perfNow() - page.visibleSince : 0;
  return ms(page.visibleMs + running);
}

function leave(page: Page): void {
  if (page.leaveSent) return;
  sendView(page, true);
  page.leaveSent = true;
  push({
    type: "page_leave",
    screen: page.screen,
    duration_ms: visibleMs(page),
    module: page.module,
  });
}

function watchReady(s: State, page: Page): void {
  const check = safe(() => {
    if (s.page !== page || page.viewSent) return stopPoll(page);
    if (perfNow() - page.started > READY_CAP_MS) return sendView(page, true);
    if (loading()) {
      page.stableChecks = 0;
      return;
    }
    page.stableChecks += 1;
    if (page.stableChecks >= READY_STABLE_CHECKS) sendView(page, false);
  });
  page.poll = setInterval(check, READY_POLL_MS);
}

/**
 * A page opened: the previous one is left. Pages call it through `UsageTracker` on every route
 * change; a wizard whose steps share one route calls it per step (`/step/basic_info`). The first
 * page's load time counts from the browser's navigation; a later one's from this call.
 */
export const trackScreen = safe((template: string, module?: Module) => {
  if (!state) return;
  const s = state;
  if (s.page && s.page.screen === template && !s.page.leaveSent) return;
  const previous = s.page;
  if (previous) leave(previous);
  const page: Page = {
    screen: template.slice(0, 120),
    from: previous?.screen,
    module,
    started: s.firstPage ? 0 : perfNow(),
    viewSent: false,
    leaveSent: false,
    visibleMs: 0,
    visibleSince: document.visibilityState === "visible" ? perfNow() : null,
    stableChecks: 0,
    poll: null,
  };
  s.firstPage = false;
  s.page = page;
  watchReady(s, page);
});

/** The page is rendered with its data now - for a page no loading marker covers. */
export const pageReady = safe(() => {
  if (state?.page) sendView(state.page, false);
});

// ---- errors ---------------------------------------------------------------------------------------

function sendNow(): void {
  flush();
}

/**
 * An error message, pop-up or banner the person saw: its code or key, never its words, and the
 * failed call's request id when there was one.
 */
export const trackError = safe((code: string, opts?: { requestId?: string | null }) => {
  if (!state) return holdUntilStarted(() => trackError(code, opts));
  push({
    type: "error_shown",
    error_code: CODE.test(code) ? code : "unspecified",
    request_id: opts?.requestId && UUID.test(opts.requestId) ? opts.requestId : undefined,
  });
  sendNow();
});

/**
 * The code to record for a failed call: the body's own `code` / `error_code` when it is one, else
 * `HTTP_<status>`; a dropped connection is `NETWORK`.
 */
export function errorCodeOf(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as { status?: unknown; body?: unknown; name?: unknown };
    const body = e.body && typeof e.body === "object" ? (e.body as Record<string, unknown>) : {};
    for (const key of ["code", "error_code"]) {
      const v = body[key];
      if (typeof v === "string" && CODE.test(v)) return v;
    }
    if (typeof e.status === "number" && e.status >= 100) return `HTTP_${e.status}`;
    if (e.name === "TypeError") return "NETWORK";
  }
  return "unspecified";
}

/** `trackError` for a failed call (an `ApiError` from the shared client, or fetch's TypeError). */
export const trackFailure = safe((error: unknown) => {
  const requestId =
    error && typeof error === "object" ? (error as { requestId?: unknown }).requestId : undefined;
  trackError(errorCodeOf(error), { requestId: typeof requestId === "string" ? requestId : null });
});

let lastFailure: { code: string; requestId: string | null; at: number } | null = null;
/** How long a failed call stays the likely cause of the next error toast. */
export const FAILURE_WINDOW_MS = 3_000;

/**
 * A call failed (an API client's refusal, or fetch's TypeError): kept a moment, so the error toast
 * the page shows for it (`trackErrorToast`) names its code and request id. Records nothing itself.
 */
export const noteFailure = safe((error: unknown) => {
  const requestId =
    error && typeof error === "object" ? (error as { requestId?: unknown }).requestId : undefined;
  lastFailure = {
    code: errorCodeOf(error),
    requestId: typeof requestId === "string" ? requestId : null,
    at: Date.now(),
  };
});

/**
 * An error toast is showing: an `error_shown` named by the call that failed just before it (within
 * 3 s), else `toast_error`. For apps whose toasts take only a sentence.
 */
export const trackErrorToast = safe(() => {
  const recent =
    lastFailure && Date.now() - lastFailure.at <= FAILURE_WINDOW_MS ? lastFailure : null;
  lastFailure = null;
  trackError(recent?.code ?? "toast_error", { requestId: recent?.requestId });
});

/** A browser error: from `window.onerror`, an unhandled rejection, or an error boundary. */
export const trackJsError = safe((error: unknown, source: ErrorSource) => {
  if (!state) return holdUntilStarted(() => trackJsError(error, source));
  if (state.jsErrors >= MAX_JS_ERRORS) return;
  state.jsErrors += 1;
  const requestId =
    error && typeof error === "object" ? (error as { requestId?: unknown }).requestId : undefined;
  push({
    type: "js_error",
    ...errorFields(error),
    request_id: typeof requestId === "string" && UUID.test(requestId) ? requestId : undefined,
    props: { source },
  });
  sendNow();
});

// ---- the tab --------------------------------------------------------------------------------------

/**
 * Start tracking (once per page; later calls only change the config). Returns the way to stop
 * (tests, and an app's unmount).
 */
export function initTracker(config: TrackerConfig): () => void {
  if (typeof window === "undefined") return () => {};
  if (state) {
    state.config = config;
    return stopTracker;
  }
  const s: State = { config, queue: [], page: null, jsErrors: 0, firstPage: true, teardown: [] };
  state = s;
  const on = (target: Window | Document, name: string, fn: (e: never) => void) => {
    const handler = safe(fn as (e: unknown) => void) as EventListener;
    target.addEventListener(name, handler);
    s.teardown.push(() => target.removeEventListener(name, handler));
  };

  on(document, "visibilitychange", () => {
    const page = s.page;
    if (document.visibilityState === "hidden") {
      if (page && page.visibleSince !== null) page.visibleMs += perfNow() - page.visibleSince;
      if (page) page.visibleSince = null;
      flush();
    } else if (page && page.visibleSince === null) {
      page.visibleSince = perfNow();
    }
  });
  on(window, "pagehide", () => {
    if (s.page) leave(s.page);
    flush();
  });
  on(window, "pageshow", (e: PageTransitionEvent) => {
    // Back from the browser's cache: the same page again, a new view.
    if (e.persisted && s.page) {
      const { screen, module } = s.page;
      s.page = null;
      s.firstPage = false;
      trackScreen(screen, module);
    }
  });
  on(window, "error", (e: ErrorEvent) => {
    if (e.error) trackJsError(e.error, "window");
  });
  on(window, "unhandledrejection", (e: PromiseRejectionEvent) => {
    trackJsError(e.reason, "promise");
  });
  const interval = setInterval(flush, FLUSH_MS);
  s.teardown.push(() => clearInterval(interval));
  // After the starting component's next effect has named the page (UsageTracker's trackScreen).
  queueMicrotask(
    safe(() => {
      const held = early;
      early = [];
      if (state === s) for (const replay of held) replay();
    }),
  );
  return stopTracker;
}

export function stopTracker(): void {
  if (!state) return;
  for (const off of state.teardown) off();
  if (state.page) stopPoll(state.page);
  state = null;
  early = [];
}

/** Tests: what is queued, unsent. */
export function _queuedForTests(): ReadonlyArray<Readonly<Event>> {
  return state ? [...state.queue] : [];
}
