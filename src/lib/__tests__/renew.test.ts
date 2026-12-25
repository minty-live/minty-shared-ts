// Renewing an app's 30-minute token before it runs out (../renew.ts, v0.76.0): only in its last six
// minutes, one renewal at a time, a refusal or failure changes nothing and never throws, and a
// token swapped meanwhile is never overwritten.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CHECK_EVERY_MS, createTokenRenewal } from "../renew";

const RENEW_URL = "http://localhost:8000/api/handoff/renew";

const b64 = (o: unknown) =>
  btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

/** An (unsigned) token with `secondsLeft` to live; `tag` tells two apart. */
function token(secondsLeft: number, tag = "old"): string {
  const exp = Math.floor(Date.now() / 1000) + secondsLeft;
  return `${b64({ alg: "HS256" })}.${b64({ exp, tag })}.sig`;
}

const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

let held: string | null;
let fetchMock: ReturnType<typeof vi.fn>;
let warn: ReturnType<typeof vi.spyOn>;
const setToken = vi.fn((fresh: string) => {
  held = fresh;
});
const renewal = createTokenRenewal({
  accountsApiUrl: "http://localhost:8000/",
  getToken: () => held,
  setToken,
});

beforeEach(() => {
  held = null;
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  setToken.mockClear();
  renewal.reset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  warn.mockRestore();
});

describe("renewSoon", () => {
  it("leaves a token with more than six minutes alone", async () => {
    held = token(600);
    await renewal.renewSoon();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does nothing without a token, or with one already run out", async () => {
    await renewal.renewSoon();
    held = token(-30);
    await renewal.renewSoon();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("swaps a token in its last six minutes for the fresh one, where the app keeps it", async () => {
    const old = token(90);
    const fresh = token(1800, "fresh");
    held = old;
    fetchMock.mockResolvedValue(answer(200, { token: fresh }));

    await renewal.renewSoon();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(RENEW_URL);
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${old}`);
    expect(setToken).toHaveBeenCalledWith(fresh, old);
    expect(held).toBe(fresh);
  });

  it("sends one renewal however many calls ask at once", async () => {
    held = token(60);
    fetchMock.mockResolvedValue(answer(200, { token: token(1800, "fresh") }));

    await Promise.all([renewal.renewSoon(), renewal.renewSoon(), renewal.renewSoon()]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["an ended sign-in", () => Promise.resolve(answer(401, { reason: "session_expired" }))],
    ["a refusal", () => Promise.resolve(answer(403, { error: "no" }))],
    ["no token in the answer", () => Promise.resolve(answer(200, {}))],
    ["a dropped connection", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("keeps the old token and does not throw on %s", async (_what, reply) => {
    const old = token(60);
    held = old;
    fetchMock.mockImplementation(reply);

    await expect(renewal.renewSoon()).resolves.toBeUndefined();

    expect(held).toBe(old);
    expect(setToken).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
  });

  it("never overwrites a token a landing put there meanwhile", async () => {
    held = token(60);
    const landed = token(1800, "landed");
    fetchMock.mockImplementation(async () => {
      held = landed;
      return answer(200, { token: token(1800, "fresh") });
    });

    await renewal.renewSoon();

    expect(held).toBe(landed);
    expect(setToken).not.toHaveBeenCalled();
  });
});

describe("start", () => {
  it("renews an open page's token when it falls due, and stops when told", async () => {
    vi.useFakeTimers();
    held = token(390);
    fetchMock.mockResolvedValue(answer(200, { token: token(1800, "fresh") }));

    const stop = renewal.start();
    expect(fetchMock).not.toHaveBeenCalled(); // 390 s left: not yet

    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS * 2); // 330 s left: due
    expect(fetchMock).toHaveBeenCalledTimes(1);

    stop();
    held = token(60);
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS * 4);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("checks again when the tab comes back into view", async () => {
    held = token(600);
    const stop = renewal.start();
    held = token(60);
    fetchMock.mockResolvedValue(answer(200, { token: token(1800, "fresh") }));

    document.dispatchEvent(new Event("visibilitychange"));
    await renewal.renewSoon();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    stop();
  });

  it("takes the app's own timings", async () => {
    vi.useFakeTimers();
    const own = createTokenRenewal({
      accountsApiUrl: "http://localhost:8000",
      getToken: () => held,
      setToken,
      renewBeforeSeconds: 60,
      checkEveryMs: 1000,
    });
    held = token(90);
    fetchMock.mockResolvedValue(answer(200, { token: token(1800, "fresh") }));

    const stop = own.start();
    expect(fetchMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(31_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    stop();
  });
});
