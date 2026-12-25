"use client";

/**
 * "Back" to the page the person came from - every app's back controls (v0.20; moved from
 * minty-web's `lib/backLink.ts` + `components/ui/BackLink.tsx`, which it had since 2026-10-05).
 *
 * "Came from" = the last entry in this tab's history on THIS origin that is not skipped:
 * - `skip`: pathnames the caller steps over (minty-web: a company's settings tabs, so moving
 *   between tabs and reloads never count; Petty Cash: the report wizard's steps, so Back from any
 *   step returns to where the wizard was entered);
 * - always: the hand-off pages (`/landing`, `/handoff/...`, `/enter`) - their codes are one-time,
 *   so going back into one is refused.
 *
 * When this origin's run of entries holds no such page:
 * - `leaveApp: true` (minty-web) - step back into the page before the run, another app's, when
 *   the tab holds one; else the fallback.
 * - `leaveApp: false` (the default) - the fallback: the other app's page was reached through a
 *   hand-off, never to be replayed.
 *
 * Without the Navigation API (Safari/iOS before 26.2, Firefox before 147) the browser's history
 * cannot be read, so this tab's own visit history is (v0.75, returned 2026-12-21): every page of
 * this origin, kept in sessionStorage by `startVisitHistory` (UsageTracker starts it on every
 * page), read with the same rules. When it holds nothing to go back to: `leaveApp` callers
 * `history.back()` when there is history (minty-web's rule before v0.20), the others follow the
 * fallback.
 */

import type { MouseEvent, ReactNode } from "react";

/** The hand-off pages every app has: never a place to go back to. */
const HANDOFF_PAGES = [/^\/landing(\/|$)/, /^\/handoff(\/|$)/, /^\/enter(\/|$)/];

export type BackOptions = { skip?: RegExp[]; leaveApp?: boolean };

type NavEntry = { index: number; url: string | null };
type NavigationLike = { currentEntry: NavEntry | null; entries(): NavEntry[] };

/** Whether `href` is a page on `origin` that Back steps over. */
export function isSkipped(href: string | null, origin: string, skip: RegExp[] = []): boolean {
  if (!href) return false;
  try {
    const url = new URL(href, origin);
    if (url.origin !== origin) return false;
    return [...HANDOFF_PAGES, ...skip].some((rule) => rule.test(url.pathname));
  } catch {
    return false;
  }
}

/**
 * How many entries to go back (0 = nothing to go back to: the fallback), or null when the
 * browser cannot say (no Navigation API).
 *
 * `navigation.entries()` lists only THIS origin's run of entries, and an entry's `index` is its
 * place in that list - not in the tab's whole history. So when every entry before this one is
 * skipped, `historyLength` tells whether another app's page came before the run: the tab holds
 * more entries than the run (a new navigation clears the forward ones).
 */
export function stepsBack(
  nav: NavigationLike | undefined,
  origin: string,
  historyLength: number,
  { skip = [], leaveApp = false }: BackOptions = {},
): number | null {
  if (!nav?.currentEntry || typeof nav.entries !== "function") return null;
  const entries = nav.entries();
  const at = nav.currentEntry.index;
  if (at < 0 || at >= entries.length) return null;
  for (let p = at - 1; p >= 0; p -= 1) {
    if (!isSkipped(entries[p].url, origin, skip)) return at - p;
  }
  return leaveApp && historyLength > entries.length ? at + 1 : 0;
}

// ---- This tab's own visit history (for browsers without the Navigation API) -------------------

/** sessionStorage key: `{ entries: [path+search+hash, ...], at: index of the current page }`. */
export const VISIT_HISTORY_KEY = "minty_back_history";
const MAX_VISITS = 50;

type Visits = { entries: string[]; at: number };

function here(): string {
  const { pathname, search, hash } = window.location;
  return `${pathname}${search}${hash}`;
}

/** The stored history, or null when there is none or it cannot be read (private mode). */
function readVisits(): Visits | null {
  try {
    const raw = window.sessionStorage.getItem(VISIT_HISTORY_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Visits;
    if (
      !Array.isArray(v?.entries) ||
      !v.entries.every((e) => typeof e === "string") ||
      !Number.isInteger(v.at) ||
      v.at < 0 ||
      v.at >= v.entries.length
    ) {
      return null;
    }
    return v;
  } catch {
    return null;
  }
}

function writeVisits(v: Visits): void {
  const over = v.entries.length - MAX_VISITS;
  const kept = over > 0 ? { entries: v.entries.slice(over), at: Math.max(0, v.at - over) } : v;
  try {
    window.sessionStorage.setItem(VISIT_HISTORY_KEY, JSON.stringify(kept));
  } catch {
    // Storage refused (private mode, quota): Back falls back as before this history existed.
  }
}

function pushVisit(url: string): void {
  const v = readVisits();
  if (!v) return writeVisits({ entries: [url], at: 0 });
  writeVisits({ entries: [...v.entries.slice(0, v.at + 1), url], at: v.at + 1 });
}

function replaceVisit(url: string): void {
  const v = readVisits();
  if (!v) return writeVisits({ entries: [url], at: 0 });
  const entries = [...v.entries];
  entries[v.at] = url;
  writeVisits({ entries, at: v.at });
}

/** The browser moved through its history (Back / Forward): find where it landed. */
function moveToVisit(url: string): void {
  const v = readVisits();
  if (!v) return writeVisits({ entries: [url], at: 0 });
  if (v.entries[v.at] === url) return;
  if (v.entries[v.at - 1] === url) return writeVisits({ ...v, at: v.at - 1 });
  if (v.entries[v.at + 1] === url) return writeVisits({ ...v, at: v.at + 1 });
  const back = v.entries.lastIndexOf(url, v.at - 1);
  if (back >= 0) return writeVisits({ ...v, at: back });
  const forward = v.entries.indexOf(url, v.at + 1);
  if (forward >= 0) return writeVisits({ ...v, at: forward });
  pushVisit(url);
}

function navigationType(): string | undefined {
  try {
    const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    return entry?.type;
  } catch {
    return undefined;
  }
}

let restore: (() => void) | null = null;

/**
 * Keep this tab's visit history: records this page, then every `pushState` / `replaceState`
 * (Next's router) and every Back / Forward (`popstate`). Idempotent; the app draws it once
 * (UsageTracker). Skip rules are applied when Back is pressed, never here.
 */
export function startVisitHistory(): void {
  if (restore || typeof window === "undefined") return;
  const url = here();
  const v = readVisits();
  if (!v || v.entries[v.at] !== url) {
    // A new document: Back / Forward into it moves the place; anything else is a new visit.
    if (navigationType() === "back_forward") moveToVisit(url);
    else pushVisit(url);
  }

  const { history } = window;
  const push = history.pushState;
  const replace = history.replaceState;
  history.pushState = function (...args: Parameters<History["pushState"]>) {
    push.apply(this, args);
    pushVisit(here());
  };
  history.replaceState = function (...args: Parameters<History["replaceState"]>) {
    replace.apply(this, args);
    replaceVisit(here());
  };
  const onPop = () => moveToVisit(here());
  window.addEventListener("popstate", onPop);
  restore = () => {
    history.pushState = push;
    history.replaceState = replace;
    window.removeEventListener("popstate", onPop);
  };
}

/** Tests only: undo `startVisitHistory` so the next call starts again. */
export function resetVisitHistoryForTests(): void {
  restore?.();
  restore = null;
}

/** `stepsBack` over the visit history, or null when there is none. */
function stepsBackFromVisits(origin: string, options: BackOptions): number | null {
  const v = readVisits();
  if (!v) return null;
  const entries = v.entries.map((url, index) => ({ index, url: `${origin}${url}` }));
  const nav: NavigationLike = { currentEntry: entries[v.at], entries: () => entries };
  // Only this origin's pages are kept, so "another app before them" is never known here.
  return stepsBack(nav, origin, entries.length, { ...options, leaveApp: false });
}

/** Go back as above, or to `fallback` when there is nothing to go back to. */
export function goBack(fallback: string, options: BackOptions = {}): void {
  const nav = (window as unknown as { navigation?: NavigationLike }).navigation;
  let steps = stepsBack(nav, window.location.origin, window.history.length, options);
  if (steps === null) {
    const visits = stepsBackFromVisits(window.location.origin, options);
    if (visits) steps = visits;
  }
  if (steps === null) {
    if (options.leaveApp && window.history.length > 1) window.history.back();
    else window.location.assign(fallback);
    return;
  }
  if (steps > 0) window.history.go(-steps);
  else window.location.assign(fallback);
}

/**
 * A real link to `href` - the fallback, what a new tab, a middle-click or no script opens -
 * whose plain click goes back to the page the person came from (`goBack`). Marked
 * `data-back-link` for tests.
 */
export function BackLink({
  href,
  className,
  ariaLabel,
  skip,
  leaveApp,
  children,
}: {
  href: string;
  className?: string;
  ariaLabel?: string;
  children: ReactNode;
} & BackOptions) {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    goBack(href, { skip, leaveApp });
  };
  return (
    <a href={href} className={className} aria-label={ariaLabel} onClick={onClick} data-back-link>
      {children}
    </a>
  );
}
