// The full-screen "Publishing to Xero" overlay (v0.72): one for Payment Request and Petty Cash
// (the user, 2026-12-21). What it promises, by role and state.

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PublishingOverlay } from "../PublishingOverlay";

const HINT = "Please do not close or navigate away.";

describe("PublishingOverlay", () => {
  it("draws nothing when closed", () => {
    render(
      <PublishingOverlay
        open={false}
        label="Publishing to Xero..."
        progress={{ kind: "indeterminate" }}
      />,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("one bill: a modal dialog, the label as status, a bar with no value, the hint", () => {
    render(
      <PublishingOverlay open label="Publishing to Xero..." progress={{ kind: "indeterminate" }} />,
    );
    const dialog = screen.getByRole("dialog", { name: "Publishing to Xero..." });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Publishing to Xero...");
    const bar = screen.getByRole("progressbar", { name: "Publishing progress" });
    expect(bar).not.toHaveAttribute("aria-valuenow");
    expect(screen.queryByText(/%$/)).not.toBeInTheDocument();
    expect(screen.getByText(HINT)).toBeInTheDocument();
  });

  it("a percentage: the bar's value and the NN%", () => {
    render(
      <PublishingOverlay
        open
        label="Sending request to Xero..."
        progress={{ kind: "percent", value: 10 }}
      />,
    );
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "10");
    expect(bar).toHaveAttribute("aria-valuemax", "100");
    expect(screen.getByText("10%")).toBeInTheDocument();
  });

  it("a count: '3 of 8 published' and the bar out of the total", () => {
    render(
      <PublishingOverlay
        open
        label="Publishing to Xero..."
        progress={{ kind: "count", done: 3, total: 8 }}
      />,
    );
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "3");
    expect(bar).toHaveAttribute("aria-valuemax", "8");
    expect(bar).toHaveAttribute("aria-valuetext", "3 of 8 published");
    expect(screen.getByText("3 of 8 published")).toBeInTheDocument();
  });

  it("Escape does nothing while it runs", () => {
    render(
      <PublishingOverlay open label="Publishing to Xero..." progress={{ kind: "indeterminate" }} />,
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("holds the page still while open and lets it go when closed", () => {
    const { rerender } = render(
      <PublishingOverlay open label="Publishing to Xero..." progress={{ kind: "indeterminate" }} />,
    );
    expect(document.body.style.overflow).toBe("hidden");
    rerender(
      <PublishingOverlay
        open={false}
        label="Publishing to Xero..."
        progress={{ kind: "indeterminate" }}
      />,
    );
    expect(document.body.style.overflow).toBe("");
  });

  it("slow: an alertdialog with the message, Check again focused, and Close", async () => {
    const onCheck = vi.fn();
    const onClose = vi.fn();
    render(
      <PublishingOverlay
        open
        label="Publishing to Xero..."
        progress={{ kind: "percent", value: 85 }}
        slow={{
          title: "Still publishing to Xero",
          message: "Publishing is taking longer than expected. Please check again later.",
          onCheck,
          onClose,
        }}
      />,
    );
    const dialog = screen.getByRole("alertdialog", { name: "Still publishing to Xero" });
    expect(dialog).toHaveAccessibleDescription(
      "Publishing is taking longer than expected. Please check again later.",
    );
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    const check = screen.getByRole("button", { name: "Check again" });
    expect(check).toHaveFocus();
    await userEvent.click(check);
    expect(onCheck).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("draws with tokens, never a hex", () => {
    render(
      <PublishingOverlay open label="Publishing to Xero..." progress={{ kind: "indeterminate" }} />,
    );
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass("bg-surface-raised");
    // only colors.css tokens: Payment Request loads the colours without tokens.css
    expect(dialog.outerHTML).not.toMatch(/text-(title|body|label)-|shadow-modal/);
    expect(dialog.outerHTML).not.toMatch(/#[0-9a-f]{3,6}\b|flask-/i);
  });
});
