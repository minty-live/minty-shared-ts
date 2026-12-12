// The tab that has just signed in never says "Your session has expired" (the user, 2026-12-12).
//
// Production, 11 Dec 21:38 HKT: an invitation accepted with Xero signed the person in and handed
// the tab to Petty Cash's /landing. The cat's name read (`useViewer`) went out at once with the
// token the browser already held - the PREVIOUS sign-in's, just ended - and its 401
// `session_expired` raised the pop-up on the very tab that had signed in two seconds before.
//
// So: while the tab is on /landing and its code is not yet swapped, the name is not read with
// the old token, and a "session expired" raised meanwhile is held, then dropped once the new
// token is stored; the name is then read with the new token.

import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { installFakeHost, type FakeHost } from "../../../test/fakeHost";
import { _resetLandingForTests, useLandingHandoff } from "../landing";
import {
  landingPending,
  resetSessionExpiredForTests,
  sessionExpiredUrl,
  showSessionExpired,
} from "../sessionExpired";
import { _setViewerLoaderForTests, useViewer } from "../viewer";

const ACCOUNTS = "https://accounts.test";
const replace = vi.fn<(href: string) => void>();
const fetchMock = vi.fn<typeof fetch>();
let host: FakeHost;

function LandingTab() {
  useLandingHandoff({
    searchParams: new URLSearchParams(window.location.search),
    router: { replace },
    setAuth: (token) => host.setToken(token),
    home: "/",
    onNoToken: () => {},
    accountsApiUrl: () => ACCOUNTS,
  });
  const viewer = useViewer();
  return <p data-testid="viewer">{viewer ? viewer.name : "nobody"}</p>;
}

/** The swap answers once `release` is called, so the test controls the moment the token lands. */
function swapAnswersWhenReleased(token: string) {
  let release = () => {};
  fetchMock.mockImplementation(
    () =>
      new Promise((resolve) => {
        release = () =>
          resolve(
            new Response(JSON.stringify({ token }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
      }),
  );
  return () => release();
}

beforeEach(() => {
  host = installFakeHost();
  replace.mockReset();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  _resetLandingForTests();
  window.sessionStorage.clear();
});

afterEach(() => {
  _setViewerLoaderForTests(null);
  act(() => resetSessionExpiredForTests());
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("the tab that has just signed in", () => {
  it("reads the name with the NEW token only, never the one the browser already held", async () => {
    host.setToken("old-ended-token");
    window.history.replaceState(null, "", "/landing?code=c1&next=%2Fpetty-cash");
    const tokensRead: string[] = [];
    _setViewerLoaderForTests(() => {
      tokensRead.push(host.currentToken());
      return Promise.resolve({ name: "Olive Vine", initials: "OV" });
    });
    const land = swapAnswersWhenReleased("new-token");

    render(<LandingTab />);
    expect(tokensRead).toEqual([]); // nothing went out with the old token
    await act(async () => land());

    await waitFor(() => expect(screen.getByTestId("viewer").textContent).toBe("Olive Vine"));
    expect(tokensRead).toEqual(["new-token"]);
    expect(replace).toHaveBeenCalledWith("/petty-cash");
    expect(sessionExpiredUrl()).toBeNull();
  });

  it("a 'session expired' for the old token, raised during the swap, is never shown", async () => {
    host.setToken("old-ended-token");
    window.history.replaceState(null, "", "/landing?code=c1&next=%2Fpetty-cash");
    _setViewerLoaderForTests(() => Promise.resolve(null));
    const land = swapAnswersWhenReleased("new-token");

    render(<LandingTab />);
    // any call still holding the old token answers 401 session_expired while the swap is on
    act(() => showSessionExpired("https://accounts.test/?next=x"));
    expect(sessionExpiredUrl()).toBeNull();
    await act(async () => land());

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/petty-cash"));
    expect(sessionExpiredUrl()).toBeNull();
    expect(landingPending()).toBe(false);
  });

  it("a code that cannot be swapped drops a held pop-up too: the landing says so itself", async () => {
    host.setToken("old-ended-token");
    window.history.replaceState(null, "", "/landing?code=c1&next=%2Fpetty-cash");
    _setViewerLoaderForTests(() => Promise.resolve(null));
    fetchMock.mockResolvedValue(new Response("{}", { status: 500 }));

    render(<LandingTab />);
    act(() => showSessionExpired("https://accounts.test/?next=x"));
    await waitFor(() => expect(landingPending()).toBe(false));
    expect(sessionExpiredUrl()).toBeNull();
  });

  it("off /landing a session that has ended still says so at once", () => {
    window.history.replaceState(null, "", "/petty-cash");
    expect(landingPending()).toBe(false);
    act(() => showSessionExpired("https://accounts.test/?next=x"));
    expect(sessionExpiredUrl()).toBe("https://accounts.test/?next=x");
  });
});
