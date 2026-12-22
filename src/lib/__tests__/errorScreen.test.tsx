// The crash screen (ErrorScreen, 2026-12-22) and the error-shown record (ErrorShown): the house
// sentence and Try again, and one js_error / error_shown usage event, never the error's words.

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Field, InlineAlert } from "../../ui";
import { HOUSE_FALLBACK } from "../errorCopy";
import { ErrorScreen } from "../ErrorScreen";
import { initTracker, stopTracker } from "../tracker";

const beacons: Array<Record<string, unknown>> = [];

beforeEach(() => {
  beacons.length = 0;
  Object.defineProperty(navigator, "sendBeacon", {
    configurable: true,
    value: vi.fn((_url: string, blob: Blob) => {
      void blob.text().then((t) => beacons.push(...JSON.parse(t).events));
      return true;
    }),
  });
  initTracker({ app: "minty_web", accountsApiUrl: "http://localhost:8000" });
});

afterEach(() => stopTracker());

const settle = () => new Promise((r) => setTimeout(r, 0));

describe("ErrorScreen", () => {
  it("says the house sentence, offers Try again, and records the crash once", async () => {
    const reset = vi.fn();
    const error = new Error("Cannot read 'Wellcome' of undefined");
    render(<ErrorScreen error={error} reset={reset} />);
    expect(screen.getByText(HOUSE_FALLBACK)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledTimes(1);
    await settle();
    const crashes = beacons.filter((e) => e.type === "js_error");
    expect(crashes).toHaveLength(1);
    expect(crashes[0]).toMatchObject({
      error_class: "Error",
      error_message: "Cannot read <value> of undefined",
      props: { source: "boundary" },
    });
  });
});

describe("error_shown from the shared pieces", () => {
  it("a Danger alert records its code and call; another tone records nothing", async () => {
    const call = "3f2b8c1e-8a4d-4b6e-9c2a-1d2e3f4a5b6c";
    render(
      <>
        <InlineAlert tone="danger" errorCode="XERO_TIMEOUT" requestId={call}>
          Xero didn&apos;t answer.
        </InlineAlert>
        <InlineAlert tone="warning">Heads up.</InlineAlert>
      </>,
    );
    await settle();
    expect(beacons.filter((e) => e.type === "error_shown")).toEqual([
      expect.objectContaining({ error_code: "XERO_TIMEOUT", request_id: call }),
    ]);
  });

  it("a field's error records its key, never its words or value", async () => {
    render(
      <Field label="Amount" error="That's more than HKD 10,000.">
        {(a11y) => <input {...a11y} defaultValue="12000" />}
      </Field>,
    );
    await settle();
    const [shown] = beacons.filter((e) => e.type === "error_shown");
    expect(shown).toMatchObject({ error_code: "field_invalid" });
    expect(JSON.stringify(beacons)).not.toMatch(/10,000|12000/);
  });
});
