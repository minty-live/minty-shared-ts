"use client";

/**
 * The `/landing` page's logic, the same in minty-web, minty-petty-cash-web and
 * minty-payment-request-web (the shared-code refactor, 2026-10-21; each had its own
 * `app/landing/page.tsx`). Its own module, apart from `./handoff.ts`, because it is a hook: a
 * server component or the proxy importing the hand-off URLs must not pull React's client hooks in.
 */

import { useEffect, useRef, useState } from "react";

import {
  _resetHandoffCodesForTests,
  HANDOFF_CODE_REFUSED,
  HandoffCodeRefused,
  redeemHandoffCodeOnce,
} from "./handoff";
import { safeNextPath } from "./safeNext";
import { settleLanding } from "./sessionExpired";
import { refreshViewer } from "./viewer";

/**
 * What the landing reads off its address: the one-time `code` (gap 4), `entity_id`, `entity_name`
 * and a safe `next`. A `token` in the address is never read (v0.17).
 */
export type LandingParams = {
  code: string;
  entityId: string;
  entityName: string;
  next: string;
};

/** The landing's address, read: absent values are "", an unsafe or absent `next` is `home`. */
export function readLanding(
  searchParams: { get(name: string): string | null },
  home: string,
): LandingParams {
  return {
    code: searchParams.get("code") ?? "",
    entityId: searchParams.get("entity_id") ?? "",
    entityName: searchParams.get("entity_name") ?? "",
    next: safeNextPath(searchParams.get("next"), home),
  };
}

export type LandingOptions = {
  /** The app's `useSearchParams()` - passed in, so a test's mock of next/navigation reaches it. */
  searchParams: { get(name: string): string | null };
  /** The app's `useRouter()`. */
  router: { replace(href: string): void };
  /** Store the token and its company (empty strings when the hand-off named none). */
  setAuth: (token: string, entityId: string, entityName: string) => void;
  /** Where a landing with no safe `next` goes. */
  home: string;
  /**
   * Reached with no code (a bookmark, a stale tab, an old `?token=` link; empty is none): the app's
   * way back. Also what the page's "Continue" runs after a refused code.
   */
  onNoToken: (landing: LandingParams) => void;
  /** accounts-api's base URL, where the code is swapped (`redeemHandoffCode`). */
  accountsApiUrl: () => string;
};

/** Where the landing is: still on its way, or a code that could not be swapped (`refused`). */
export type LandingState = { refused: string | null };

/** Test seam: forget the swaps made so far. */
export function _resetLandingForTests(): void {
  _resetHandoffCodesForTests();
}

/** Where the landing notes its last automatic way back after a stale code (this tab only). */
export const STALE_RETRY_KEY = "minty-landing-stale-retry";
/** At most one automatic way back a minute: a fresh code refused again shows the sentence. */
const STALE_RETRY_MS = 60_000;

/**
 * May a used or run-out code go the app's way back by itself? Yes once a minute per tab - the
 * time is written before the page leaves, so a fresh hand-off whose code is refused again stops
 * at the sentence and never loops. No storage (blocked): no, the sentence and Continue show.
 */
function mayGoBackAfterStaleCode(): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(STALE_RETRY_KEY));
    if (last > 0 && Date.now() - last < STALE_RETRY_MS) return false;
    window.sessionStorage.setItem(STALE_RETRY_KEY, String(Date.now()));
    return true;
  } catch (err) {
    console.warn("[handoff] no session storage, so a stale code waits for Continue", err);
    return false;
  }
}

/**
 * The code out of the address bar, everything else kept: a reload, Back or a restored tab then
 * finds no code and goes the app's way back (a fresh hand-off) instead of sending a spent one.
 */
function forgetCodeInAddress(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("code")) return;
  url.searchParams.delete("code");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

/**
 * The `/landing` page's logic, the same in every app: accounts-api's hand-off arrives as
 * `/landing?code=<one-time code>&next=<path>&entity_id=…&entity_name=…` (gap 4). The code is
 * taken out of the address at once (2026-12-01), then swapped for the token
 * (`redeemHandoffCode`), which is stored before `router.replace` goes to the safe `next`. A code
 * used or run out (400 - a reload, an old tab) goes the app's `onNoToken` by itself, at most once a
 * minute per tab (the user, 2026-12-01: silent while the person is signed in); any other refusal,
 * or a second within the minute, leaves `refused` set to the sentence to show, and the page offers
 * its "Continue" (`onNoToken`). With no code, the app's `onNoToken` straight away (minty-web and
 * Petty Cash go back through their re-handoff, the payments app to accounts-api's `/entity`); a
 * `?token=` in the address is never stored (v0.17 - an address is not a way to hand anyone a
 * session). Each landing acts once: dropping the code re-renders the page (Next syncs the address
 * into `useSearchParams`) and Strict Mode runs the effect twice, and neither may go back or swap
 * again.
 */
export function useLandingHandoff({
  searchParams,
  router,
  setAuth,
  home,
  onNoToken,
  accountsApiUrl,
}: LandingOptions): LandingState {
  const [refused, setRefused] = useState<string | null>(null);
  const handled = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const landing = readLanding(searchParams, home);
    if (!landing.code) {
      onNoToken(landing);
      return;
    }
    forgetCodeInAddress();
    redeemHandoffCodeOnce(accountsApiUrl(), landing.code).then(
      (token) => {
        if (!mounted.current) return;
        setAuth(token, landing.entityId, landing.entityName);
        settleLanding(); // a pop-up raised for the old token is dropped (2026-12-12)
        refreshViewer();
        router.replace(landing.next);
      },
      (err: unknown) => {
        if (!mounted.current) return;
        settleLanding(); // the landing's own sentence, or its way back, says what happened
        if (err instanceof HandoffCodeRefused && err.status === 400 && mayGoBackAfterStaleCode()) {
          onNoToken(landing);
          return;
        }
        setRefused(err instanceof Error && err.message ? err.message : HANDOFF_CODE_REFUSED);
      },
    );
  }, [searchParams, router, setAuth, home, onNoToken, accountsApiUrl]);
  return { refused };
}
