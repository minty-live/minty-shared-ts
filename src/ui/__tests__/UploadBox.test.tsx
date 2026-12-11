import { createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { UploadBox } from "../UploadBox";

const MINTY = "Minty reads it and fills in the amount, supplier and account code for you.";

function box(props: Partial<Parameters<typeof UploadBox>[0]> = {}) {
  const onOpen = vi.fn();
  const onDrop = vi.fn();
  render(
    <UploadBox
      title="Upload a receipt"
      formats="PDF, JPG, PNG, HEIC up to 10MB"
      hintId="hint"
      onOpen={onOpen}
      onDrop={onDrop}
      {...props}
    />,
  );
  return { onOpen, onDrop, el: screen.getByRole("button", { name: "Upload a receipt" }) };
}

function drop(el: HTMLElement, files: File[], types = ["Files"]) {
  const event = createEvent.drop(el);
  Object.defineProperty(event, "dataTransfer", { value: { files, types } });
  fireEvent(el, event);
}

describe("UploadBox (the user's design, 2026-12-10)", () => {
  it("without a field label or hint id, the title names it and the formats describe it", () => {
    render(
      <UploadBox
        title="Upload bank slips"
        formats="PDF up to 10MB"
        onOpen={vi.fn()}
        onDrop={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Upload bank slips" })).toHaveAccessibleDescription(
      "Browse files or drag and drop · PDF up to 10MB",
    );
  });

  it("says what Minty does, with the sparkle, while a reader can read", () => {
    box({ mintyText: MINTY });
    expect(screen.getByText(MINTY)).toBeInTheDocument();
    expect(screen.getByTestId("upload-box-sparkle")).toBeInTheDocument();
    expect(screen.getByText("Browse files")).toBeInTheDocument();
    expect(document.getElementById("hint")).toHaveTextContent(
      "Browse files or drag and drop · PDF, JPG, PNG, HEIC up to 10MB",
    );
  });

  it("with a reader: Beta after the title, the box still named by the title alone (2026-12-10)", () => {
    const { el } = box({ mintyText: MINTY });
    expect(within(el).getByText("Beta")).toBeInTheDocument();
    expect(el).toHaveAccessibleName("Upload a receipt");
  });

  it("the reflection sweeps the tile and the badge, none under reduced motion (2026-12-11)", () => {
    const { el } = box({ mintyText: MINTY });
    const bands = el.querySelectorAll("[data-shimmer]");
    expect(bands).toHaveLength(2);
    // both bands are the Beta pill's blue (the user, 2026-12-11)
    expect(bands[0].getAttribute("style")).toContain("--color-status-info-ink");
    expect(bands[1].getAttribute("style")).toContain("--color-status-info-ink");
    bands.forEach((band) => {
      expect(band).toHaveClass("animate-minty-shine", "motion-reduce:hidden");
      expect(band).toHaveAttribute("aria-hidden", "true");
    });
  });

  it("the arrow stays link teal, with or without a reader (the user, 2026-12-11)", () => {
    box({ mintyText: MINTY });
    expect(screen.getByTestId("upload-box-arrow")).toHaveClass("text-text-link");
  });

  it("the AI mark twinkles, and holds still for reduced motion", () => {
    box({ mintyText: MINTY });
    const mark = screen.getByTestId("upload-box-sparkle-mark");
    expect(mark).toHaveClass("animate-minty-sparkle");
    expect(mark).toHaveClass("motion-reduce:animate-none");
  });

  it("without a reader: no Minty sentence and no sparkle", () => {
    box();
    expect(screen.queryByText(MINTY)).not.toBeInTheDocument();
    expect(screen.queryByTestId("upload-box-sparkle")).not.toBeInTheDocument();
    expect(screen.queryByText("Beta")).not.toBeInTheDocument();
    expect(document.querySelector("[data-shimmer]")).toBeNull();
  });

  it("a click, Enter or Space opens the picker", async () => {
    const user = userEvent.setup();
    const { onOpen, el } = box();
    await user.click(el);
    el.focus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onOpen).toHaveBeenCalledTimes(3);
  });

  it("files dropped on it are given over; a drop of no files is not", () => {
    const { onDrop, el } = box();
    const file = new File(["x"], "r.png", { type: "image/png" });
    drop(el, [file]);
    expect(onDrop).toHaveBeenCalledWith([file]);
    drop(el, []);
    expect(onDrop).toHaveBeenCalledTimes(1);
  });

  it("disabled: nothing opens and nothing is dropped", async () => {
    const user = userEvent.setup();
    const { onOpen, onDrop, el } = box({ disabled: true });
    await user.click(el);
    drop(el, [new File(["x"], "r.png")]);
    expect(onOpen).not.toHaveBeenCalled();
    expect(onDrop).not.toHaveBeenCalled();
    expect(el).toHaveAttribute("aria-disabled", "true");
  });

  it("invalid draws the danger border; a field label names it when given", () => {
    render(
      <>
        <span id="label">Receipt/Document</span>
        <UploadBox
          title="Upload a receipt"
          formats="PDF"
          invalid
          labelledBy="label"
          onOpen={vi.fn()}
          onDrop={vi.fn()}
        />
      </>,
    );
    const el = screen.getByRole("button", { name: "Receipt/Document" });
    expect(el.className).toContain("border-action-danger");
  });
});
