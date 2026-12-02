// The Terms refusal every API sends (the T&C rework, 2026-12-02): recognised by its code only, and
// answered by one trip to the acceptance panel.

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  goToTermsPanel,
  isTermsOwed,
  resetTermsOwedForTests,
  TERMS_ACCEPTANCE_REQUIRED,
  termsPanelUrl,
} from "../termsOwed";

afterEach(() => resetTermsOwedForTests());

describe("isTermsOwed", () => {
  it("is a 403 carrying the code", () => {
    expect(TERMS_ACCEPTANCE_REQUIRED).toBe("terms_acceptance_required");
    expect(
      isTermsOwed(403, {
        error: "Accept Minty's terms to continue.",
        code: "terms_acceptance_required",
      }),
    ).toBe(true);
    expect(isTermsOwed(403, { detail: "x", code: "terms_acceptance_required" })).toBe(true);
  });

  it("is nothing else", () => {
    expect(isTermsOwed(403, { error: "Access denied" })).toBe(false);
    expect(isTermsOwed(401, { code: "terms_acceptance_required" })).toBe(false);
    expect(isTermsOwed(403, "terms_acceptance_required")).toBe(false);
    expect(isTermsOwed(403, null)).toBe(false);
  });
});

describe("the way to the panel", () => {
  it("is accounts-api's company list", () => {
    expect(termsPanelUrl("https://accounts-api.dailyminty.com/")).toBe(
      "https://accounts-api.dailyminty.com/entity",
    );
    expect(termsPanelUrl("http://localhost:8000")).toBe("http://localhost:8000/entity");
  });

  it("is taken once", () => {
    const navigate = vi.fn();
    goToTermsPanel("http://a.test/entity", navigate);
    goToTermsPanel("http://a.test/entity", navigate);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("http://a.test/entity");
  });
});
