// The /landing page's logic (lib/landing.ts), ported from minty-web's and minty-petty-cash-web's
// app/__tests__/landing.test.tsx and minty-payment-request-web's app/landing/__tests__/page.test.tsx.
// Gap 4 (2026-11-09): a one-time code is swapped for the token, which is stored before the page
// moves on to a SAFE next; no code - an old ?token= link included - is the app's own way back,
// storing nothing. 2026-12-01: the code leaves the address as soon as it is read, and a used or
// run-out one (400) goes the app's way back once a minute; any other refusal says so and waits.

import { act, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HANDOFF_CODE_REFUSED } from "../handoff";
import {
  _resetLandingForTests,
  readLanding,
  useLandingHandoff,
  type LandingParams,
} from "../landing";

const replace = vi.fn<(href: string) => void>();
const setAuth = vi.fn<(token: string, entityId: string, entityName: string) => void>();
const onNoToken = vi.fn<(landing: LandingParams) => void>();
const router = { replace };
const ACCOUNTS = "https://accounts.test";
const accountsApiUrl = () => ACCOUNTS;
const fetchMock = vi.fn<typeof fetch>();

function Landing({ query, home = "/entities" }: { query: string; home?: string }) {
  const { refused } = useLandingHandoff({
    searchParams: new URLSearchParams(query),
    router,
    setAuth,
    home,
    onNoToken,
    accountsApiUrl,
  });
  return refused ? <p role="alert">{refused}</p> : null;
}

/** Every swap answers the same - a fresh Response each time (a body can be read only once). */
const swapAnswers = (status: number, body: unknown) =>
  fetchMock.mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    ),
  );

beforeEach(() => {
  replace.mockReset();
  setAuth.mockReset();
  onNoToken.mockReset();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  _resetLandingForTests();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => vi.unstubAllGlobals());

describe("readLanding", () => {
  it("reads every value, absent ones as empty strings", () => {
    expect(
      readLanding(
        new URLSearchParams(
          "token=t&entity_id=e&entity_name=Olive%20%26%20Vine&next=%2Fa%3Fb%3D1%23c",
        ),
        "/",
      ),
    ).toEqual({
      code: "",
      entityId: "e",
      entityName: "Olive & Vine",
      next: "/a?b=1#c",
    });
    expect(readLanding(new URLSearchParams(""), "/home")).toEqual({
      code: "",
      entityId: "",
      entityName: "",
      next: "/home",
    });
  });

  it.each(["https://evil.example/steal", "//evil.example/steal", "/\\evil.example", "entity/x"])(
    "refuses %s as next",
    (next) => {
      expect(readLanding(new URLSearchParams({ next }), "/").next).toBe("/");
    },
  );
});

describe("useLandingHandoff", () => {
  it("never stores a token from the address: an old ?token= link goes the app's way back", () => {
    render(<Landing query="token=t1&entity_id=e1&entity_name=Co&next=%2Fsubscription" />);
    expect(setAuth).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
    expect(onNoToken).toHaveBeenCalledWith({
      code: "",
      entityId: "e1",
      entityName: "Co",
      next: "/subscription",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("no token: the app's way back with the safe next and the company, storing nothing", () => {
    render(<Landing query="entity_id=e1&entity_name=Co&next=%2F%2Fevil.com" />);
    expect(onNoToken).toHaveBeenCalledWith({
      code: "",
      entityId: "e1",
      entityName: "Co",
      next: "/entities",
    });
    expect(setAuth).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("an empty code counts as none", () => {
    render(<Landing query="code=&next=%2Fprofile" />);
    expect(onNoToken).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
  });

  it("swaps a one-time code for the token, then stores it and moves on, unsafe next home (gap 4)", async () => {
    swapAnswers(200, { token: "swapped.jwt" });
    render(<Landing query="code=c0de&entity_id=e1&entity_name=Co&next=%2Fsubscription" />);
    await waitFor(() => expect(setAuth).toHaveBeenCalledWith("swapped.jwt", "e1", "Co"));
    expect(replace).toHaveBeenCalledWith("/subscription");
    _resetLandingForTests();
    render(<Landing query="code=c2&next=https%3A%2F%2Fevil.com" home="/" />);
    await waitFor(() => expect(replace).toHaveBeenLastCalledWith("/"));
    expect(fetchMock.mock.calls[0][0]).toBe(`${ACCOUNTS}/api/handoff/redeem`);
    expect(onNoToken).not.toHaveBeenCalled();
  });

  it("swaps the code once even when React runs the effect twice (Strict Mode)", async () => {
    swapAnswers(200, { token: "swapped.jwt" });
    render(
      <StrictMode>
        <Landing query="code=once&next=%2Fa" />
      </StrictMode>,
    );
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/a"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("takes the code out of the address at once, keeping everything else", async () => {
    let answer: (r: Response) => void = () => {};
    fetchMock.mockImplementation(() => new Promise<Response>((resolve) => (answer = resolve)));
    window.history.replaceState(
      null,
      "",
      "/landing?next=%2Fa&code=c0de&entity_id=e1&entity_name=Co",
    );
    render(<Landing query="next=%2Fa&code=c0de&entity_id=e1&entity_name=Co" />);
    expect(window.location.pathname).toBe("/landing");
    expect(new URLSearchParams(window.location.search).get("code")).toBeNull();
    expect(window.location.search).toBe("?next=%2Fa&entity_id=e1&entity_name=Co");
    answer(new Response(JSON.stringify({ token: "t" }), { status: 200 }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/a"));
  });

  it("the re-render that drops the code neither goes back nor loses the token", async () => {
    let answer: (r: Response) => void = () => {};
    fetchMock.mockImplementation(() => new Promise<Response>((resolve) => (answer = resolve)));
    const { rerender } = render(<Landing query="code=c0de&entity_id=e1&next=%2Fa" />);
    rerender(<Landing query="entity_id=e1&next=%2Fa" />); // Next syncs the stripped address
    expect(onNoToken).not.toHaveBeenCalled();
    await act(async () => answer(new Response(JSON.stringify({ token: "t" }), { status: 200 })));
    expect(setAuth).toHaveBeenCalledWith("t", "e1", "");
    expect(replace).toHaveBeenCalledWith("/a");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("a used or run-out code (400) goes the app's way back by itself, saying nothing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    swapAnswers(400, { error: HANDOFF_CODE_REFUSED });
    render(<Landing query="code=used&entity_id=e1&entity_name=Co&next=%2Fa" />);
    await waitFor(() =>
      expect(onNoToken).toHaveBeenCalledWith({
        code: "used",
        entityId: "e1",
        entityName: "Co",
        next: "/a",
      }),
    );
    expect(onNoToken).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(setAuth).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem("minty-landing-stale-retry")).not.toBeNull();
    warn.mockRestore();
  });

  it("a second stale code within a minute shows its sentence and goes nowhere by itself", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    window.sessionStorage.setItem("minty-landing-stale-retry", String(Date.now() - 30_000));
    swapAnswers(400, { error: HANDOFF_CODE_REFUSED });
    render(<Landing query="code=used&next=%2Fa" />);
    expect(await screen.findByRole("alert")).toHaveTextContent(HANDOFF_CODE_REFUSED);
    expect(onNoToken).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("a stale code a minute after the last goes back by itself again", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    window.sessionStorage.setItem("minty-landing-stale-retry", String(Date.now() - 61_000));
    swapAnswers(400, { error: HANDOFF_CODE_REFUSED });
    render(<Landing query="code=used&next=%2Fa" />);
    await waitFor(() => expect(onNoToken).toHaveBeenCalledTimes(1));
    warn.mockRestore();
  });

  it("another app's code (403) or no network shows the sentence and goes nowhere by itself", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    swapAnswers(403, { error: HANDOFF_CODE_REFUSED });
    const first = render(<Landing query="code=elsewhere&next=%2Fa" />);
    expect(await screen.findByRole("alert")).toHaveTextContent(HANDOFF_CODE_REFUSED);
    first.unmount();
    _resetLandingForTests();
    fetchMock.mockReset();
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<Landing query="code=offline&next=%2Fa" />);
    expect(await screen.findByRole("alert")).toHaveTextContent(HANDOFF_CODE_REFUSED);
    expect(onNoToken).not.toHaveBeenCalled();
    expect(setAuth).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem("minty-landing-stale-retry")).toBeNull();
    warn.mockRestore();
    error.mockRestore();
  });
});
