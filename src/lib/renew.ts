/**
 * Renewing an app's 30-minute token before it runs out (v0.76.0, 2026-12-25; from
 * minty-petty-cash-web's and minty-payment-request-web's `lib/renew.ts` of 2026-12-24).
 *
 * The token lapses 30 minutes after the hand-off whatever the person is doing, while the Minty
 * sign-in behind it lives on as long as they are active (60 idle minutes). Without this, the first
 * call after the lapse was refused and the page went back through the hand-off - a save refused
 * under the person's fingers (production, 2026-12-23 22:52 HKT). Within the last
 * `renewBeforeSeconds` of its life, the token is swapped for a fresh one at accounts-api's
 * `POST /api/handoff/renew` - before every call (`renewSoon`) and every `checkEveryMs` while a
 * page is open, and when the tab comes back into view (`start`).
 *
 * accounts-api renews only while the sign-in is open and never counts the renewal as activity, so
 * the app still signs out when Minty does. Any refusal or failure changes nothing here: the call
 * goes out as before and its own 401 decides (the hand-off, or "Your session has expired"). One
 * renewal at a time; nothing here ever throws. Each app says where its token lives (`getToken`,
 * `setToken`): a cookie (minty-web), this tab's sessionStorage (onboarding).
 */

import { isTokenExpired, isTokenExpiringSoon } from "./auth";
import { tabSessionId, uuid } from "./tracker";

/** How long before the token's `exp` it is renewed, unless the app says otherwise. */
export const RENEW_BEFORE_SECONDS = 6 * 60;
/** How often an open page checks whether its token is due, unless the app says otherwise. */
export const CHECK_EVERY_MS = 30_000;

export type TokenRenewalOptions = {
  /** accounts-api's base address (`ACCOUNTS_API_URL`); the route is `/api/handoff/renew`. */
  accountsApiUrl: string;
  /** The token the app sends now, if any. */
  getToken: () => string | null | undefined;
  /** Keep the fresh token where the app keeps it (only called while `previous` is still current). */
  setToken: (fresh: string, previous: string) => void;
  renewBeforeSeconds?: number;
  checkEveryMs?: number;
};

export type TokenRenewal = {
  /** Renew the token when it is due - else nothing. Resolves once the renewal is over. */
  renewSoon: () => Promise<void>;
  /** Check every `checkEveryMs` and when the tab comes back into view. Returns the stop. */
  start: () => () => void;
  /** Tests only: forget a renewal in flight. */
  reset: () => void;
};

export function createTokenRenewal(options: TokenRenewalOptions): TokenRenewal {
  const before = options.renewBeforeSeconds ?? RENEW_BEFORE_SECONDS;
  const every = options.checkEveryMs ?? CHECK_EVERY_MS;
  const url = `${options.accountsApiUrl.replace(/\/+$/, "")}/api/handoff/renew`;
  let inFlight: Promise<void> | null = null;

  async function renew(previous: string): Promise<void> {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${previous}`,
          "Content-Type": "application/json",
          "X-Request-ID": uuid(),
          "X-Minty-Session": tabSessionId(),
        },
        body: "{}",
      });
      if (!res.ok) {
        console.warn(`[session] token renewal refused (${res.status}); the next call decides`);
        return;
      }
      const body = (await res.json().catch(() => null)) as { token?: unknown } | null;
      if (typeof body?.token !== "string" || !body.token) {
        console.warn("[session] token renewal answered without a token; the next call decides");
        return;
      }
      // A landing (or another tab) may have swapped the token meanwhile: theirs is newer.
      if (options.getToken() !== previous) return;
      options.setToken(body.token, previous);
    } catch (failed) {
      console.warn("[session] token renewal failed; the next call decides", failed);
    }
  }

  function renewSoon(): Promise<void> {
    const token = options.getToken();
    if (!token || !isTokenExpiringSoon(token, before) || isTokenExpired(token)) {
      return inFlight ?? Promise.resolve();
    }
    inFlight ??= renew(token).finally(() => {
      inFlight = null;
    });
    return inFlight;
  }

  function start(): () => void {
    const check = () => void renewSoon();
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    const timer = setInterval(check, every);
    document.addEventListener("visibilitychange", onVisible);
    check();
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }

  return {
    renewSoon,
    start,
    reset: () => {
      inFlight = null;
    },
  };
}
