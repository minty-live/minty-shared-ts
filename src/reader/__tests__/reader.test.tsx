// The document reader (src/reader): its generic rules, the one-read-at-a-time hook with the quiet
// failure line's switch, and the classic-look pieces. Each app's own field rules and words are
// tested in the app (minty-petty-cash-web lib/expenseAi.ts, minty-payment-request-web
// lib/invoiceReader.ts).

import { act, render, renderHook, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AI_CAUTION,
  BETA_LABEL,
  CONFIRM_LABEL,
  IN_FIELD_CONFIRM_PADDING,
  InFieldConfirm,
  confirmed,
  unconfirmed,
  unconfirmedWarning,
  AiCaution,
  AI_SUGGESTED_CHECK,
  convertedShortText,
  convertedText,
  documentWarningOf,
  documentWarningText,
  evidenceRefusalOf,
  exchangeFailedOf,
  exchangeFields,
  exchangeKept,
  exchangeNote,
  exchangeOf,
  rateText,
  severalDocuments,
  CHECK_RING,
  EMPTY_RING,
  outlined,
  outlineOf,
  outlineRing,
  PLEASE_CHECK,
  AllowanceNote,
  type Exchange,
  allowanceText,
  canRead,
  cleared,
  createReaderLatch,
  edited,
  failureOf,
  fillable,
  FILL_IN_MANUALLY,
  MAX_READ_RETRIES,
  ReadButton,
  ReadFailedNotice,
  readFailureOf,
  readFailureText,
  TRY_AGAIN,
  LARGE_READING_CAT_MS,
  READING_CAT_ASSETS,
  READING_CAT_MP4,
  READING_CAT_STILL,
  READING_CAT_WEBM,
  ReadingCat,
  readingCatSize,
  readingCatText,
  ReaderNote,
  readerState,
  readerStatusOf,
  ReadFailedLine,
  ReadingNotice,
  SuggestedLine,
  SUGGESTED_RING,
  suggestionsOf,
  usedNote,
  useDocumentReader,
  MIN_READING_MS,
  _setMinReadingMsForTests,
  withoutDetectedName,
  withoutSuggestions,
  type ReaderSpec,
  type ReaderState,
} from "..";

type V = { date: string; amount: string };
type F = "date" | "amount";
const TODAY = "2026-11-04";
const SPEC: ReaderSpec<V, F> = {
  touchOnSame: true,
  cleared: (field) => (field === "date" ? { date: TODAY } : { amount: "" }),
  same: (field, before, after) =>
    field === "amount" && Number(before.amount) === Number(after.amount),
};
const start = (): ReaderState<V, F> => readerState<V, F>({ date: TODAY, amount: "" });

describe("the answer", () => {
  it("is trusted only in its shape", () => {
    expect(suggestionsOf({ suggestions: { amount: 1 }, reason: null })).toEqual({ amount: 1 });
    expect(suggestionsOf({ suggestions: null, reason: "timeout" })).toBeNull();
    expect(suggestionsOf("nonsense")).toBeNull();
  });

  it("is a failure to mention only when a read came back with nothing", () => {
    for (const reason of [
      "timeout",
      "provider_error",
      "rate_limited",
      "file_too_large",
      "invalid_reply",
    ])
      expect(failureOf({ suggestions: null, reason })).toBe(true);
    for (const reason of ["disabled", "not_configured", "no_context"])
      expect(failureOf({ suggestions: null, reason })).toBe(false);
    expect(failureOf({ suggestions: { amount: {} }, reason: "no_usable_field" })).toBe(false);
    expect(failureOf(null)).toBe(true);
  });

  it("names what went wrong by what the person can do (the user, 2026-11-26)", () => {
    const kind = (answer: unknown) => readFailureOf(answer)?.kind ?? null;
    for (const reason of ["timeout", "provider_error", "invalid_reply", "truncated"])
      expect(kind({ suggestions: null, reason })).toBe("unreadable");
    expect(kind(null)).toBe("unreadable"); // no answer at all
    expect(kind({ suggestions: null, reason: "rate_limited" })).toBe("busy");
    expect(readFailureOf({ suggestions: null, reason: "file_too_large", max_file_mb: 8 })).toEqual({
      kind: "too_large",
      maxFileMb: 8,
    });
    for (const reason of ["disabled", "not_configured", "no_context"])
      expect(kind({ suggestions: null, reason })).toBe("unavailable");
    // never a failure: suggestions, the allowance used up, a refusal, a reason we don't know
    expect(kind({ suggestions: { amount: {} }, reason: null })).toBeNull();
    for (const reason of ["limit_reached", "several_documents", "something_new"])
      expect(kind({ suggestions: null, reason })).toBeNull();
  });

  it("says each failure in the user's words, and stops offering a try once none is left", () => {
    const unreadable = { kind: "unreadable", maxFileMb: null } as const;
    expect(readFailureText(unreadable, "receipt", true)).toBe(
      "Minty couldn't read this receipt. Please try again or fill in the details.",
    );
    expect(readFailureText(unreadable, "invoice", false)).toBe(
      "Minty couldn't read this invoice. Please fill in the details.",
    );
    expect(readFailureText({ kind: "busy", maxFileMb: null }, "receipt", true)).toBe(
      "Minty is busy. Please try again in a minute.",
    );
    expect(readFailureText({ kind: "too_large", maxFileMb: null }, "receipt", false)).toBe(
      "This file is too large (max 10 MB).",
    );
    expect(readFailureText({ kind: "too_large", maxFileMb: 8 }, "invoice", false)).toBe(
      "This file is too large (max 8 MB).",
    );
    expect(readFailureText({ kind: "unavailable", maxFileMb: null }, "receipt", false)).toBe(
      "Minty isn't available for this entity yet.",
    );
  });
});

describe("the session latch", () => {
  beforeEach(() => sessionStorage.clear());

  it("switches the reader off for the session on an off answer, per reader", () => {
    const receipts = createReaderLatch("test.receipts");
    const invoices = createReaderLatch("test.invoices");
    receipts.noteAnswer({ reason: "timeout" });
    expect(receipts.readerOff()).toBe(false);
    receipts.noteAnswer({ reason: "disabled" });
    expect(receipts.readerOff()).toBe(true);
    expect(invoices.readerOff()).toBe(false);
    expect(sessionStorage.getItem("test.receipts")).toBe("off");
    receipts.reset();
    expect(receipts.readerOff()).toBe(false);
  });
});

describe("the rules around a form's own values", () => {
  it("an untouched default counts as fillable, a touched one never - even re-picked unchanged", () => {
    const s = start();
    expect(fillable(s, "date", false, true)).toBe(true);
    const repicked = edited(s, "date", { date: TODAY }, SPEC);
    expect(repicked.values).toEqual(s.values);
    expect(fillable(repicked, "date", false, true)).toBe(false);
    expect(fillable(repicked, "amount", true)).toBe(true);
  });

  it("without defaults, the same value again is no change at all", () => {
    const s = start();
    expect(edited(s, "amount", { amount: "" }, { cleared: SPEC.cleared })).toBe(s);
  });

  it("an edit takes the marking and the note; an edit the form calls the same keeps them", () => {
    const s: ReaderState<V, F> = {
      ...start(),
      values: { date: "2026-10-20", amount: "45" },
      marks: { date: "high", amount: "high" },
      notes: { amount: { text: "x", fill: { amount: "50" }, band: "high" } },
    };
    const grouped = edited(s, "amount", { amount: "45.00" }, SPEC);
    expect(grouped.marks.amount).toBe("high");
    expect(grouped.values.amount).toBe("45.00");
    const changed = edited(s, "date", { date: "2026-10-21" }, SPEC);
    expect(changed.marks).toEqual({ amount: "high" });
    expect(changed.touched).toEqual({ date: true });
  });

  it("Clear puts a field's default back, not a blank", () => {
    const s: ReaderState<V, F> = {
      ...start(),
      values: { date: "2026-10-20", amount: "45" },
      marks: { date: "high", amount: "medium" },
    };
    expect(cleared(s, "date", SPEC).values.date).toBe(TODAY);
    expect(cleared(s, "amount", SPEC).values.amount).toBe("");
    expect(cleared(start(), "date", SPEC)).toEqual(start()); // only a marked field
  });

  it("a note's value goes in marked; another document takes every suggestion back", () => {
    const s: ReaderState<V, F> = {
      ...start(),
      values: { date: "2026-10-20", amount: "9" },
      marks: { date: "high" },
      notes: { amount: { text: "x", fill: { amount: "50" }, band: "low" } },
      detectedName: "New Co",
    };
    const used = usedNote(s, "amount");
    expect(used.values.amount).toBe("50");
    expect(used.marks.amount).toBe("low");
    const fresh = withoutSuggestions(used, SPEC);
    expect(fresh.values).toEqual({ date: TODAY, amount: "" });
    expect(fresh.marks).toEqual({});
    expect(withoutDetectedName(s).detectedName).toBeNull();
  });
});

describe("useDocumentReader", () => {
  const file = new File(["%PDF-1.4"], "invoice.pdf", { type: "application/pdf" });
  const latch = () => createReaderLatch(`test.reader.${Math.random()}`);

  // The user, 2026-12-07: the scan shows for at least 3 s (its whole sped-up loop), and what a
  // read found shows as it goes - never behind it.
  describe("at least 3 seconds", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      _setMinReadingMsForTests(MIN_READING_MS);
    });
    afterEach(() => {
      vi.useRealTimers();
      _setMinReadingMsForTests(0);
    });
    const settle = () => act(async () => vi.advanceTimersByTimeAsync(0));

    it("is 3 seconds", () => expect(MIN_READING_MS).toBe(3000));

    it("an answer at once is held until 3 s, then fills as the reading ends", async () => {
      const post = vi.fn().mockResolvedValue({ suggestions: { amount: 1 }, reason: null });
      const got = vi.fn();
      const { result } = renderHook(() =>
        useDocumentReader({ post, field: "f", latch: latch(), onSuggestions: got }),
      );
      act(() => void result.current.read(file));
      await settle();
      expect(post).toHaveBeenCalledTimes(1);
      await act(async () => vi.advanceTimersByTimeAsync(2900));
      expect(got).not.toHaveBeenCalled();
      expect(result.current.reading).toBe(true);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      expect(got).toHaveBeenCalledWith({ amount: 1 });
      expect(result.current.reading).toBe(false);
    });

    it("an answer after 3 s fills as it arrives", async () => {
      let answer: (v: unknown) => void = () => undefined;
      const post = vi.fn(() => new Promise((resolve) => (answer = resolve)));
      const got = vi.fn();
      const { result } = renderHook(() =>
        useDocumentReader({ post, field: "f", latch: latch(), onSuggestions: got }),
      );
      act(() => void result.current.read(file));
      await act(async () => vi.advanceTimersByTimeAsync(4000));
      expect(result.current.reading).toBe(true);
      await act(async () => answer({ suggestions: { amount: 2 }, reason: null }));
      await settle();
      expect(got).toHaveBeenCalledWith({ amount: 2 });
      expect(result.current.reading).toBe(false);
    });

    it("a failure is held the same way", async () => {
      const post = vi.fn().mockResolvedValue({ suggestions: null, reason: "timeout" });
      const { result } = renderHook(() =>
        useDocumentReader({ post, field: "f", latch: latch(), onSuggestions: () => true }),
      );
      act(() => void result.current.read(file));
      await act(async () => vi.advanceTimersByTimeAsync(1000));
      expect(result.current.failed).toBe(false);
      expect(result.current.reading).toBe(true);
      await act(async () => vi.advanceTimersByTimeAsync(2000));
      expect(result.current.failed).toBe(true);
      expect(result.current.reading).toBe(false);
    });

    it("cancelling inside the 3 s applies nothing", async () => {
      const post = vi.fn().mockResolvedValue({ suggestions: { amount: 1 }, reason: null });
      const got = vi.fn();
      const { result } = renderHook(() =>
        useDocumentReader({ post, field: "f", latch: latch(), onSuggestions: got }),
      );
      act(() => void result.current.read(file));
      await act(async () => vi.advanceTimersByTimeAsync(1000));
      act(() => result.current.cancel());
      expect(result.current.reading).toBe(false);
      await act(async () => vi.advanceTimersByTimeAsync(5000));
      expect(got).not.toHaveBeenCalled();
    });
  });

  it("posts the document under its field and hands the suggestions over", async () => {
    const post = vi.fn().mockResolvedValue({ suggestions: { amount: 1 }, reason: null });
    const got = vi.fn();
    const { result } = renderHook(() =>
      useDocumentReader({ post, field: "invoice", latch: latch(), onSuggestions: got }),
    );
    await act(() => result.current.read(file));
    const form = post.mock.calls[0][0] as FormData;
    expect((form.get("invoice") as File).name).toBe("invoice.pdf");
    expect(got).toHaveBeenCalledWith({ amount: 1 });
    expect(result.current).toMatchObject({ reading: false, failed: false });
  });

  it("raises the quiet line for a failed read, a cut connection, or nothing shown", async () => {
    for (const post of [
      vi.fn().mockResolvedValue({ suggestions: null, reason: "timeout" }),
      vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
    ]) {
      const { result } = renderHook(() =>
        useDocumentReader({ post, field: "f", latch: latch(), onSuggestions: () => true }),
      );
      await act(() => result.current.read(file));
      expect(result.current.failed).toBe(true);
    }
    const nothing = vi.fn().mockResolvedValue({ suggestions: { a: 1 }, reason: "no_usable_field" });
    const { result } = renderHook(() =>
      useDocumentReader({ post: nothing, field: "f", latch: latch(), onSuggestions: () => false }),
    );
    await act(() => result.current.read(file));
    expect(result.current.failed).toBe(true);
    act(() => result.current.cancel());
    expect(result.current.failed).toBe(false);
  });

  it("hands the document's type warning to the form, read or refused, and clears it otherwise", async () => {
    // the user, 2026-11-24: a warning, never a refusal - the suggestions still fill
    const answers = [
      { suggestions: { amount: 1 }, reason: null, document_warning: "bank_payment_confirmation" },
      { suggestions: null, reason: "several_documents", document_warning: "other" },
      { suggestions: { amount: 1 }, reason: null },
    ];
    const warned = vi.fn();
    const got = vi.fn();
    for (const answer of answers) {
      const post = vi.fn().mockResolvedValue(answer);
      const { result } = renderHook(() =>
        useDocumentReader({
          post,
          field: "f",
          latch: latch(),
          onSuggestions: got,
          onWarning: warned,
        }),
      );
      await act(() => result.current.read(file));
    }
    expect(warned.mock.calls).toEqual([["bank_payment_confirmation"], ["other"], [null]]);
    expect(got).toHaveBeenCalledTimes(2); // a warned read still fills
  });

  it("hands a refused document to the form, never as the quiet failure line", async () => {
    // several documents in the file - the only refusal (the user, 2026-11-25)
    for (const reason of ["several_documents"]) {
      const post = vi.fn().mockResolvedValue({ suggestions: null, reason });
      const refused = vi.fn();
      const got = vi.fn();
      const { result } = renderHook(() =>
        useDocumentReader({
          post,
          field: "f",
          latch: latch(),
          onSuggestions: got,
          onRefused: refused,
        }),
      );
      await act(() => result.current.read(file));
      expect(refused).toHaveBeenCalledWith(reason);
      expect(got).not.toHaveBeenCalled();
      expect(result.current.failed).toBe(false);
    }
  });

  it("says it isn't available when switched off, and never reads again that session", async () => {
    // the user, 2026-11-26: it used to say nothing
    const l = latch();
    const post = vi.fn().mockResolvedValue({ suggestions: null, reason: "disabled" });
    const { result } = renderHook(() =>
      useDocumentReader({ post, field: "f", latch: l, onSuggestions: () => true }),
    );
    await act(() => result.current.read(file));
    expect(result.current.failure?.kind).toBe("unavailable");
    expect(result.current.canRetry).toBe(false);
    await act(() => result.current.read(file));
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("lets the person try the same document twice more, then no more", async () => {
    const post = vi.fn().mockResolvedValue({ suggestions: null, reason: "timeout" });
    const { result } = renderHook(() =>
      useDocumentReader({ post, field: "f", latch: latch(), onSuggestions: () => true }),
    );
    await act(() => result.current.read(file));
    for (let left = MAX_READ_RETRIES; left > 0; left -= 1) {
      expect(result.current).toMatchObject({ canRetry: true, retriesLeft: left });
      await act(() => result.current.retry());
    }
    expect(post).toHaveBeenCalledTimes(1 + MAX_READ_RETRIES);
    expect(result.current).toMatchObject({ canRetry: false, retriesLeft: 0, failed: true });
    await act(() => result.current.retry()); // nothing left: no call
    expect(post).toHaveBeenCalledTimes(1 + MAX_READ_RETRIES);
    expect((post.mock.calls[2][0] as FormData).get("f")).toBeInstanceOf(File); // the same document
  });

  it("offers a try when busy, never when the file is too large", async () => {
    for (const [reason, retryable] of [
      ["rate_limited", true],
      ["file_too_large", false],
    ] as const) {
      const post = vi.fn().mockResolvedValue({ suggestions: null, reason });
      const { result } = renderHook(() =>
        useDocumentReader({ post, field: "f", latch: latch(), onSuggestions: () => true }),
      );
      await act(() => result.current.read(file));
      expect(result.current.canRetry).toBe(retryable);
    }
  });

  it("a retry that reads clears the message; Fill in manually puts it away", async () => {
    const post = vi
      .fn()
      .mockResolvedValueOnce({ suggestions: null, reason: "provider_error" })
      .mockResolvedValueOnce({ suggestions: { amount: 1 }, reason: null });
    const got = vi.fn();
    const { result } = renderHook(() =>
      useDocumentReader({ post, field: "f", latch: latch(), onSuggestions: got }),
    );
    await act(() => result.current.read(file));
    await act(() => result.current.retry());
    expect(got).toHaveBeenCalledWith({ amount: 1 });
    expect(result.current.failure).toBeNull();

    const failing = vi.fn().mockResolvedValue({ suggestions: null, reason: "timeout" });
    const second = renderHook(() =>
      useDocumentReader({ post: failing, field: "f", latch: latch(), onSuggestions: got }),
    );
    await act(() => second.result.current.read(file));
    act(() => second.result.current.dismiss());
    expect(second.result.current.failed).toBe(false);
  });

  it("drops an answer for a document no longer there", async () => {
    let answer!: (value: unknown) => void;
    const post = vi.fn(() => new Promise((resolve) => (answer = resolve)));
    const got = vi.fn();
    const { result } = renderHook(() =>
      useDocumentReader({ post, field: "f", latch: latch(), onSuggestions: got }),
    );
    let pending!: Promise<void>;
    act(() => {
      pending = result.current.read(file);
    });
    await vi.waitFor(() => expect(post).toHaveBeenCalled());
    act(() => result.current.cancel());
    await act(async () => {
      answer({ suggestions: { a: 1 }, reason: null });
      await pending;
    });
    expect(got).not.toHaveBeenCalled();
    expect(result.current.failed).toBe(false);
  });
});

describe("the classic pieces", () => {
  it("say why a read failed, with Try again only while one is left (the user, 2026-11-26)", async () => {
    const retry = vi.fn();
    const manual = vi.fn();
    const text = "Minty couldn't read this receipt. Please try again or fill in the details.";
    const { rerender } = render(<ReadFailedNotice text={text} onRetry={retry} onManual={manual} />);
    const status = screen.getByRole("status"); // polite, never an alert
    expect(status).toHaveTextContent(text);
    const again = within(status).getByRole("button", { name: TRY_AGAIN });
    const fill = within(status).getByRole("button", { name: FILL_IN_MANUALLY });
    for (const b of [again, fill]) expect(b).toHaveClass("min-h-11"); // 44px to tap
    await userEvent.click(again);
    await userEvent.click(fill);
    expect(retry).toHaveBeenCalledTimes(1);
    expect(manual).toHaveBeenCalledTimes(1);
    rerender(
      <ReadFailedNotice text="Minty is busy. Please fill in the details." onManual={manual} />,
    );
    expect(screen.queryByRole("button", { name: TRY_AGAIN })).toBeNull();
    expect(screen.getByRole("button", { name: FILL_IN_MANUALLY })).toBeInTheDocument();
  });

  it("draw the app's words, a 44px Clear and a polite failure line", async () => {
    const clear = vi.fn();
    const use = vi.fn();
    render(
      <>
        <ReadingNotice
          title="Minty is reading the invoice details."
          detail="You can keep typing."
        />
        <SuggestedLine
          id="s1"
          text="Suggested from the invoice. Check it before you submit."
          clearLabel="Clear the suggested value for this field"
          onClear={clear}
        />
        <ReaderNote
          text={'The invoice reads "<b>x</b>".'}
          action="Use the value from the invoice"
          onAction={use}
        />
        <ReadFailedLine text="I couldn't read this invoice. Enter the details yourself." />
      </>,
    );
    expect(screen.getAllByRole("status").map((n) => n.textContent)).toEqual([
      "Minty is reading the invoice details.You can keep typing.",
      "I couldn't read this invoice. Enter the details yourself.",
    ]);
    const button = screen.getByRole("button", { name: "Clear the suggested value for this field" });
    // the phone wrap (the user, 2026-11-25): Clear follows the sentence in one text block, so a
    // long line wraps as words, never the sparkle or Clear alone on a line
    const sentence = screen.getByText("Suggested from the invoice. Check it before you submit.");
    expect(sentence.parentElement).toBe(button.parentElement);
    expect(sentence.parentElement).toHaveClass("min-w-0");
    expect(button).toHaveClass("whitespace-nowrap");
    // 44px to tap (20px line + 4 above + 20 below; 36 + 8 + 8 wide), never over the field above
    expect(button).toHaveClass(
      "relative",
      "before:absolute",
      "before:-top-1",
      "before:-bottom-5",
      "before:-inset-x-2",
    );
    await userEvent.click(button);
    await userEvent.click(screen.getByRole("button", { name: "Use the value from the invoice" }));
    expect(clear).toHaveBeenCalledTimes(1);
    expect(use).toHaveBeenCalledTimes(1);
    expect(screen.getByText('The invoice reads "<b>x</b>".')).toBeInTheDocument(); // text, never markup
    expect(SUGGESTED_RING).toBe("ring-2 ring-border-selected ring-offset-1");
  });

  it("draw a field to check in the warning ink", () => {
    render(
      <SuggestedLine
        id="s2"
        text="Please check"
        tone="check"
        clearLabel="Clear"
        onClear={vi.fn()}
      />,
    );
    // the line (the sentence and its actions sit in an inner block since Confirm, 2026-12-02)
    expect(screen.getByText("Please check").closest("div")?.parentElement).toHaveClass(
      "text-status-warning-ink",
    );
  });

  it("draw the caution under AI-filled fields: the owner's sentence, read with the form", () => {
    render(<AiCaution id="ai-caution" />);
    const note = screen.getByText(AI_CAUTION);
    expect(AI_CAUTION).toBe("AI suggestions may be inaccurate.");
    expect(note).toHaveAttribute("id", "ai-caution");
    expect(note).toHaveClass("text-sm"); // never under 12px
    expect(note).toHaveClass("text-text-secondary"); // secondary ink (the user, 2026-12-07; amber before)
    expect(note).not.toHaveClass("text-status-warning-ink");
    expect(note).not.toHaveAttribute("role"); // not an alert: it stays on the form, quietly
  });

  it("draw the read button: 44px, radius 12, never a submit", async () => {
    const read = vi.fn();
    const submit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(
      <form onSubmit={submit}>
        <ReadButton label="Read the receipt" onClick={read} />
      </form>,
    );
    const button = screen.getByRole("button", { name: "Read the receipt" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveClass("min-h-11", "rounded-[12px]");
    await userEvent.click(button);
    expect(read).toHaveBeenCalledTimes(1);
    expect(submit).not.toHaveBeenCalled();
  });
  it("draw the read button as onboarding's Auto Fill: mint edge, the Minty mark, a sparkle, the shimmer (the user, 2026-12-07)", () => {
    render(<ReadButton label="Read with Minty" onClick={() => {}} />);
    const button = screen.getByRole("button", { name: "Read with Minty" });
    expect(button).toHaveClass("border-2", "border-action-primary", "bg-surface-card");
    // the mark is decoration: the name stays the label
    const mark = button.querySelector("img");
    expect(mark).toHaveAttribute("src", "/minty-mark.png");
    expect(mark).toHaveAttribute("alt", "");
    expect(button.querySelector("svg")).not.toBeNull(); // the sparkle
    // a light band sweeps across every few seconds, never under reduced motion
    const shimmer = button.querySelector("[data-shimmer]");
    expect(shimmer).toHaveClass("animate-minty-shimmer", "motion-reduce:hidden");
    expect(shimmer).toHaveAttribute("aria-hidden", "true");
  });

  it("draw the read button without the shimmer while it is disabled", () => {
    render(<ReadButton label="Read with Minty" onClick={() => {}} disabled />);
    const button = screen.getByRole("button", { name: "Read with Minty" });
    expect(button).toBeDisabled();
    expect(button.querySelector("[data-shimmer]")).toBeNull();
  });

  it("draw the read button's mark from the address it is given", () => {
    render(<ReadButton label="Read with Minty" onClick={() => {}} markSrc="/m.png" />);
    expect(screen.getByRole("button").querySelector("img")).toHaveAttribute("src", "/m.png");
  });
});

// ---------------------------------------------------------------------------------------------
// The company's AI reads (owner, 2026-11-18): one allowance for Petty Cash and Payment Request.

describe("the AI allowance", () => {
  const open = {
    enabled: true,
    reads_used: null,
    reads_limit: null,
    reads_left: null,
    percent_left: 80,
    blocked: false,
    resumes_at: null,
  };

  it("says nothing about how much is left while there is room (the user, 2026-11-26)", () => {
    expect(allowanceText(open)).toBeNull();
    expect(allowanceText({ enabled: true, reads_left: 7, reads_limit: 10 })).toBeNull();
    expect(canRead(open)).toBe(true);
    render(<AllowanceNote id="ai-left" status={open} />);
    expect(screen.queryByText(/allowance left| left$/)).toBeNull();
  });

  it("says nothing when the reader is off or the API sends no count", () => {
    expect(allowanceText({ enabled: false })).toBeNull();
    expect(allowanceText({ enabled: true })).toBeNull();
    expect(canRead({ enabled: false })).toBe(false);
    expect(canRead(null)).toBe(false);
  });

  it("says why reading stopped, for good or until a date", () => {
    const usedUp = { ...open, percent_left: 0, blocked: true };
    expect(allowanceText(usedUp)).toBe(
      "Your entity has used its AI allowance. Fill in the details yourself.",
    );
    expect(canRead(usedUp)).toBe(false);
    const paused = { ...usedUp, resumes_at: "2026-11-19T09:00:00+00:00" };
    expect(allowanceText(paused)).toBe(
      "AI reading is paused until 19 Nov. Fill in the details yourself for now.",
    );
  });

  it("reads the status out of an answer only when it has the shape", () => {
    expect(readerStatusOf({ suggestions: null, reason: "limit_reached", reader: open })).toEqual(
      open,
    );
    expect(readerStatusOf({ suggestions: null, reason: "timeout" })).toBeNull();
    expect(readerStatusOf({ reader: { percent_left: 3 } })).toBeNull();
  });

  it("draws the line beside the button and the button disabled with it", () => {
    const blocked = { ...open, percent_left: 0, blocked: true };
    render(
      <>
        <ReadButton label="Read receipt" onClick={() => {}} disabled describedBy="ai-left" />
        <AllowanceNote id="ai-left" status={blocked} />
      </>,
    );
    const button = screen.getByRole("button", { name: "Read receipt" });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(/used its AI allowance/);
  });

  it("is not a failure when the allowance is used up, and hands the status to the form", async () => {
    const latch = createReaderLatch("test.allowance");
    latch.reset();
    const onStatus = vi.fn();
    const blocked = { ...open, percent_left: 0, blocked: true };
    const post = vi
      .fn()
      .mockResolvedValue({ suggestions: null, reason: "limit_reached", reader: blocked });
    const { result } = renderHook(() =>
      useDocumentReader({ post, field: "receipt", latch, onSuggestions: () => true, onStatus }),
    );

    await act(() => result.current.read(new File(["%PDF"], "r.pdf", { type: "application/pdf" })));

    expect(onStatus).toHaveBeenCalledWith(blocked);
    expect(result.current.failed).toBe(false);
    expect(latch.readerOff()).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------
// An amount read in another currency (owner, 2026-11-19): converted at Frankfurter's rate.

const EXCHANGE: Exchange = {
  original_currency: "USD",
  original_amount: "12.34",
  rate: "7.846",
  rate_date: "2026-11-13",
  date_basis: "receipt",
  source: "Frankfurter",
};
/** A currency weaker than the company's: under 1 HKD a unit, stored as Frankfurter gives it. */
const PHP: Exchange = {
  ...EXCHANGE,
  original_currency: "PHP",
  original_amount: "10000",
  rate: "0.13456",
};

describe("an amount converted from another currency", () => {
  it("reads the API's exchange, and nothing that isn't one", () => {
    expect(exchangeOf({ amount: {}, exchange: EXCHANGE })).toEqual(EXCHANGE);
    expect(exchangeOf({ exchange: { ...EXCHANGE, date_basis: "invoice" } })).toBeNull();
    expect(exchangeOf({ exchange: { ...EXCHANGE, rate: "" } })).toBeNull();
    expect(exchangeOf({})).toBeNull();
    expect(exchangeOf(null)).toBeNull();
    expect(exchangeFailedOf({ exchange_failed: { currency: "TWD" } })).toBe("TWD");
    expect(exchangeFailedOf({ exchange_failed: {} })).toBeNull();
  });

  it("travels with the line only while the amount is still the converted one", () => {
    expect(exchangeKept("96.82", "96.82")).toBe(true);
    expect(exchangeKept("1,096.82", "1096.82")).toBe(true); // the field's grouping
    expect(exchangeKept("96.8", "96.80")).toBe(true);
    expect(exchangeKept("96.83", "96.82")).toBe(false);
    expect(exchangeKept("", "96.82")).toBe(false);
  });

  it("gives the save its six fields by the API's names", () => {
    expect(exchangeFields(EXCHANGE)).toEqual({
      original_currency: "USD",
      original_amount: "12.34",
      exchange_rate: "7.846",
      exchange_rate_date: "2026-11-13",
      exchange_rate_basis: "receipt",
      exchange_rate_source: "Frankfurter",
    });
  });

  it("says how it was converted, which way the rate runs, and why its day differs", () => {
    expect(convertedText(EXCHANGE, "HKD")).toBe(
      "converted from USD\u00a012.34 at 1 USD = 7.85 HKD (13 Nov 2026 rate)",
    );
    // a Sunday's receipt: Friday's rate, and the page says why
    expect(convertedText({ ...EXCHANGE, asked_date: "2026-11-15" }, "HKD")).toBe(
      "converted from USD\u00a012.34 at 1 USD = 7.85 HKD (13 Nov 2026 rate, the last business day before 15 Nov 2026)",
    );
    expect(convertedText({ ...EXCHANGE, asked_date: "2026-11-13" }, "HKD")).toBe(
      "converted from USD\u00a012.34 at 1 USD = 7.85 HKD (13 Nov 2026 rate)",
    );
    // the weaker currency on the right (owner, 2026-11-24)
    expect(convertedText({ ...PHP }, "HKD")).toBe(
      "converted from PHP\u00a010,000.00 at 1 HKD = 7.43 PHP (13 Nov 2026 rate)",
    );
    // no company code: no rate at all, never a rate naming one currency
    expect(convertedText(EXCHANGE)).toBe("converted from USD\u00a012.34 (13 Nov 2026 rate)");
    // the suggested lines short form (the user, 2026-12-10): no date, no "from"
    expect(AI_SUGGESTED_CHECK).toBe("AI suggested. Please check.");
    expect(convertedShortText(EXCHANGE, "HKD")).toBe("USD 12.34 converted at 1 USD = 7.85 HKD");
    expect(convertedShortText({ ...PHP }, "HKD")).toBe(
      "PHP 10,000.00 converted at 1 HKD = 7.43 PHP",
    );
    expect(convertedShortText(EXCHANGE)).toBe("USD 12.34 converted");
  });

  it("writes a rate as 1 of the stronger currency, 2 decimals, rounded (owner, 2026-11-24)", () => {
    // the stored rate is the company currency per 1 foreign unit; only the display flips
    expect(rateText(EXCHANGE, "HKD")).toBe("1 USD = 7.85 HKD");
    expect(rateText(PHP, "HKD")).toBe("1 HKD = 7.43 PHP");
    expect(rateText({ ...EXCHANGE, original_currency: "KRW", rate: "0.0058306" }, "HKD")).toBe(
      "1 HKD = 171.51 KRW",
    );
    expect(rateText({ ...EXCHANGE, rate: "1.3412" }, "SGD")).toBe("1 USD = 1.34 SGD");
    expect(rateText({ ...EXCHANGE, original_currency: "IDR", rate: "0.00008" }, "SGD")).toBe(
      "1 SGD = 12,500.00 IDR",
    );
    expect(rateText({ ...EXCHANGE, original_currency: "MOP", rate: "1" }, "HKD")).toBe(
      "1 MOP = 1.00 HKD",
    );
    // the saved line keeps the rate at full precision
    expect(exchangeFields(PHP).exchange_rate).toBe("0.13456");
  });

  it("marks the read button Beta: a blue pill beside the label, the button's name unchanged (the user, 2026-11-26)", () => {
    render(<ReadButton label="Read receipt" onClick={() => {}} />);
    const button = screen.getByRole("button", { name: "Read receipt" });
    const pill = within(button).getByText(BETA_LABEL);
    expect(BETA_LABEL).toBe("Beta");
    expect(pill).toHaveClass(
      "bg-status-info-bg",
      "text-status-info-ink",
      "rounded-full",
      "text-xs",
    );
    expect(pill).toHaveAttribute("aria-hidden", "true");
  });

  it("marks the caution Beta beside the sentence, the sentence still the description (the user, 2026-11-26)", () => {
    render(<AiCaution id="c" />);
    const pill = screen.getByText(BETA_LABEL);
    expect(pill).toHaveClass("bg-status-info-bg", "text-status-info-ink");
    expect(pill).not.toHaveAttribute("aria-hidden");
    expect(pill.closest("div")).toContainElement(document.getElementById("c"));
    expect(document.getElementById("c")).not.toContainElement(pill);
  });

  it("the caution is one sentence, the same for a receipt, an invoice and a converted amount", () => {
    render(<AiCaution id="c" />);
    expect(document.getElementById("c")).toHaveTextContent(/^AI suggestions may be inaccurate\.$/);
  });

  it("notes the original amount and the rate, both currencies named (owner, 2026-11-24)", () => {
    // plain spaces: the description goes to Xero
    expect(exchangeNote(EXCHANGE, "HKD")).toBe("(USD 12.34 @ 1 USD = 7.85 HKD)");
    expect(exchangeNote(PHP, "HKD")).toBe("(PHP 10,000.00 @ 1 HKD = 7.43 PHP)");
  });
});

describe("a document that may not be a receipt or invoice (the user, 2026-11-24)", () => {
  it("reads the warning out of an answer, and nothing else", () => {
    for (const kind of ["bank_payment_confirmation", "other", "unreadable"])
      expect(documentWarningOf({ suggestions: null, reason: null, document_warning: kind })).toBe(
        kind,
      );
    expect(
      documentWarningOf({ suggestions: {}, reason: null, document_warning: "receipt" }),
    ).toBeNull();
    expect(
      documentWarningOf({ suggestions: {}, reason: null, document_warning: "selfie" }),
    ).toBeNull();
    expect(documentWarningOf({ suggestions: {}, reason: null })).toBeNull();
    expect(documentWarningOf(null)).toBeNull();
  });

  it("says what it looks like and asks for a check, naming what the form expects", () => {
    expect(documentWarningText("bank_payment_confirmation", "receipt")).toBe(
      "This looks like a bank payment confirmation, not a receipt. Check that you've attached the receipt or invoice before you save.",
    );
    expect(documentWarningText("bank_payment_confirmation", "invoice")).toBe(
      "This looks like a bank payment confirmation, not an invoice. Check that you've attached the receipt or invoice before you save.",
    );
    expect(documentWarningText("other", "receipt")).toBe(
      "This doesn't look like a receipt or invoice. Check the file before you save.",
    );
    expect(documentWarningText("unreadable", "invoice")).toBe(
      "This document is hard to read. Check it, or attach a clearer copy.",
    );
  });
});

describe("a file holding several documents - the only refusal (the user, 2026-11-25)", () => {
  it("reads that refusal out of an answer, and nothing else", () => {
    expect(evidenceRefusalOf({ suggestions: null, reason: "several_documents" })).toBe(
      "several_documents",
    );
    // the description is not mandatory: an older API's refusal is no refusal here
    expect(evidenceRefusalOf({ suggestions: null, reason: "no_description" })).toBeNull();
    expect(evidenceRefusalOf({ suggestions: null, reason: "timeout" })).toBeNull();
    expect(evidenceRefusalOf({ suggestions: { a: 1 }, reason: "several_documents" })).toBeNull();
    expect(evidenceRefusalOf(null)).toBeNull();
    // not the quiet "couldn't read" line
    expect(failureOf({ suggestions: null, reason: "several_documents" })).toBe(false);
  });

  it("says why in the user's words, naming what was read", () => {
    expect(severalDocuments("receipt")).toEqual({
      title: "More than one receipt",
      text: "This file seems to contain more than one receipt. Please upload one receipt per entry.",
    });
    expect(severalDocuments("invoice")).toEqual({
      title: "More than one invoice",
      text: "This file seems to contain more than one invoice. Please upload one invoice per entry.",
    });
  });
});

describe("the outlines after a read (the user, 2026-11-25)", () => {
  const read = (): ReaderState<V, F> =>
    outlined(
      { ...start(), values: { date: "2026-10-20", amount: "" }, marks: { date: "medium" } },
      { empty: ["amount"], check: ["date"] },
    );

  it("an empty field is red, a field to check orange, any other suggestion teal", () => {
    const s = read();
    expect(outlineOf(s, "amount")).toBe("empty");
    expect(outlineOf(s, "date")).toBe("check");
    expect(outlineRing(s, "amount")).toBe(EMPTY_RING);
    expect(outlineRing(s, "date")).toBe(CHECK_RING);
    const teal = outlined(s, { empty: [], check: [] });
    expect(outlineOf(teal, "date")).toBe("suggested");
    expect(outlineRing(teal, "date")).toBe(SUGGESTED_RING);
    expect(outlineOf(start(), "date")).toBeNull();
    expect(outlineRing(start(), "date")).toBe("");
    expect(EMPTY_RING).toBe("ring-2 ring-action-danger ring-offset-1");
    expect(CHECK_RING).toBe("ring-2 ring-status-warning-ink ring-offset-1");
    expect(PLEASE_CHECK).toBe("Please check");
  });

  it("only a suggested field is outlined to check", () => {
    const s = outlined(start(), { empty: [], check: ["date"] });
    expect(outlineOf(s, "date")).toBeNull();
  });

  it("an edit takes the outline away; Clear takes the orange; a used note the red", () => {
    const s = read();
    expect(outlineOf(edited(s, "amount", { amount: "12" }, SPEC), "amount")).toBeNull();
    expect(outlineOf(edited(s, "date", { date: "2026-10-21" }, SPEC), "date")).toBeNull();
    expect(outlineOf(cleared(s, "date", SPEC), "date")).toBeNull();
    const noted: ReaderState<V, F> = {
      ...s,
      notes: { amount: { text: "x", fill: { amount: "50" }, band: "medium" } },
    };
    expect(outlineOf(usedNote(noted, "amount"), "amount")).toBe("suggested");
  });

  it("another document takes every outline back", () => {
    const fresh = withoutSuggestions(read(), SPEC);
    expect(outlineOf(fresh, "amount")).toBeNull();
    expect(outlineOf(fresh, "date")).toBeNull();
  });
});

// The owner, 2026-12-02: a small Confirm (the Beta pill's size) on every suggestion line, and a
// warning on Add while any suggestion is not confirmed.
describe("confirming a suggestion (the owner, 2026-12-02)", () => {
  const read = (): ReaderState<V, F> =>
    outlined(
      {
        ...start(),
        values: { date: "2026-10-20", amount: "12" },
        marks: { date: "medium", amount: "high" },
        notes: { amount: { text: "x", fill: { amount: "50" }, band: "medium" } },
        detectedName: "Kwok Transport",
      },
      { empty: [], check: ["date"] },
    );

  it("keeps the value and takes the marking, the outline and the check away", () => {
    const s = confirmed(read(), "date");
    expect(s.values.date).toBe("2026-10-20");
    expect(s.marks.date).toBeUndefined();
    expect(s.checks?.date).toBeUndefined();
    expect(s.touched.date).toBe(true);
    expect(outlineOf(s, "date")).toBeNull();
    // the rest stays: the other suggestion, its note, the offered name
    expect(s.marks.amount).toBe("high");
    expect(s.notes.amount).toBeDefined();
    expect(s.detectedName).toBe("Kwok Transport");
  });

  it("changes nothing for a field holding no suggestion", () => {
    const s = start();
    expect(confirmed(s, "date")).toBe(s);
  });

  it("lists the amber suggestions still to confirm, in the order asked - never the teal ones", () => {
    // the owner, 2026-12-02: Confirm only where the read is unsure (orange "Please check")
    const s = read(); // date is orange, amount teal
    expect(unconfirmed(s, ["amount", "date"])).toEqual(["date"]);
    expect(unconfirmed(confirmed(s, "date"), ["amount", "date"])).toEqual([]);
    expect(unconfirmed(cleared(s, "date", SPEC), ["amount", "date"])).toEqual([]);
    expect(unconfirmed(start(), ["amount", "date"])).toEqual([]);
  });

  it("words the block for a receipt and an invoice: no going on as it is (the user, 2026-12-07)", () => {
    expect(unconfirmedWarning("receipt", ["amount"], "add the expense")).toEqual({
      title: "Confirm the suggestions",
      text: "Minty filled the amount from the receipt and it isn't confirmed yet. Confirm, change or clear it before you add the expense.",
    });
    expect(
      unconfirmedWarning("invoice", ["amount", "supplier", "due date"], "send the payment request"),
    ).toEqual({
      title: "Confirm the suggestions",
      text: "Minty filled the amount, supplier and due date from the invoice and they aren't confirmed yet. Confirm, change or clear them before you send the payment request.",
    });
  });

  it("draws Confirm as Clear is drawn: under the sentence on a phone, at the line's end from sm", async () => {
    const confirm = vi.fn();
    const { rerender } = render(
      <SuggestedLine
        id="s1"
        text="Please check"
        tone="check"
        clearLabel="Clear"
        onClear={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: /Confirm/ })).toBeNull();

    rerender(
      <SuggestedLine
        id="s1"
        text="Please check"
        tone="check"
        clearLabel="Clear"
        onClear={vi.fn()}
        onConfirm={confirm}
        confirmLabel="Confirm the amount"
      />,
    );
    const button = screen.getByRole("button", { name: "Confirm the amount" });
    const clear = screen.getByRole("button", { name: "Clear" });
    expect(CONFIRM_LABEL).toBe("Confirm");
    expect(button).toHaveTextContent("Confirm");
    // the owner, 2026-12-02: "the same design as Clear" - every class Clear has, its 44px area too
    for (const name of Array.from(clear.classList)) expect(button).toHaveClass(name);
    // a phone: its own line under the sentence (outside the sentence's paragraph); sm: the line's end
    const sentence = screen.getByText("Please check");
    expect(sentence.parentElement).not.toContainElement(button);
    expect(button.parentElement).toHaveClass("sm:flex");
    expect(button).toHaveClass("sm:ml-auto");
    await userEvent.click(button);
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it("can leave Confirm to the form: inside the input at its right edge (the user, 2026-12-10)", async () => {
    const confirm = vi.fn();
    render(
      <div>
        <div className="relative">
          <input aria-label="Description" />
          <InFieldConfirm onConfirm={confirm} confirmLabel="Confirm the description" />
        </div>
        <SuggestedLine
          id="s1"
          text="Please check"
          tone="check"
          clearLabel="Clear"
          onClear={vi.fn()}
          onConfirm={confirm}
          confirmInField
        />
      </div>,
    );
    // one Confirm only - the line's is dropped; Clear stays
    const buttons = screen.getAllByRole("button", { name: /Confirm/ });
    expect(buttons).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Clear" })).toBeInTheDocument();
    expect(buttons[0]).toHaveClass("absolute", "right-3");
    expect(buttons[0].parentElement).toContainElement(screen.getByLabelText("Description"));
    expect(IN_FIELD_CONFIRM_PADDING).toBe("pr-24");
    await userEvent.click(buttons[0]);
    expect(confirm).toHaveBeenCalledTimes(1);
  });
});

describe("the reading cat (the user, 2026-11-26)", () => {
  const NOW = Date.parse("2026-11-26T12:00:00Z");
  const hoursAgo = (h: number) => new Date(NOW - h * 3600 * 1000).toISOString();

  it("is large before a person's first read and for a day after it, small from then on", () => {
    expect(readingCatSize(null, NOW)).toBe("large");
    expect(readingCatSize({ enabled: true }, NOW)).toBe("large");
    expect(readingCatSize({ enabled: true, first_read_at: null }, NOW)).toBe("large");
    expect(readingCatSize({ enabled: true, first_read_at: hoursAgo(23) }, NOW)).toBe("large");
    expect(readingCatSize({ enabled: true, first_read_at: hoursAgo(25) }, NOW)).toBe("small");
    expect(LARGE_READING_CAT_MS).toBe(24 * 3600 * 1000);
  });

  it("says Minty, never Minty AI", () => {
    expect(readingCatText("large", "receipt")).toBe("Minty is reading your receipt…");
    expect(readingCatText("large", "invoice")).toBe("Minty is reading your invoice…");
    expect(readingCatText("small", "invoice")).toBe("Reading…");
  });

  it("lists every file it draws, for each app to serve", () => {
    expect(READING_CAT_ASSETS).toEqual([READING_CAT_WEBM, READING_CAT_MP4, READING_CAT_STILL]);
  });

  it("is Minty scanning, a 3:2 clip (the user, 2026-12-07)", () => {
    expect(READING_CAT_ASSETS).toEqual([
      "/reader/minty-scanning.webm",
      "/reader/minty-scanning.mp4",
      "/reader/minty-scanning-still.webp",
    ]);
    const { container } = render(<ReadingCat size="large" document="receipt" />);
    const video = container.querySelector("video")!;
    expect(video).toHaveAttribute("width", "480");
    expect(video).toHaveAttribute("height", "320");
    expect(video).toHaveClass("aspect-[3/2]");
  });

  it("plays a silent loop - WebM, then MP4 for Safari - with the words as the status", () => {
    const { container } = render(<ReadingCat size="large" document="receipt" />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Minty is reading your receipt…");
    const video = container.querySelector("video")!;
    expect(video).toHaveAttribute("aria-hidden", "true");
    expect(video.loop && video.autoplay && video.muted).toBe(true);
    expect(video).toHaveAttribute("muted"); // iOS autoplays only a muted video
    expect(video).toHaveAttribute("playsinline");
    expect(video).toHaveAttribute("poster", READING_CAT_STILL);
    expect([...video.querySelectorAll("source")].map((s) => [s.src, s.type])).toEqual([
      [expect.stringContaining(READING_CAT_WEBM), "video/webm"],
      [expect.stringContaining(READING_CAT_MP4), "video/mp4"],
    ]);
  });

  it("after the first day is the same cat, saying only Reading… (the user, 2026-11-26)", () => {
    const later = render(<ReadingCat size="small" document="invoice" />);
    expect(screen.getByRole("status")).toHaveTextContent(/^Reading…$/);
    const laterCat = later.container.querySelector("video")!.className;
    later.unmount();
    const first = render(<ReadingCat size="large" document="invoice" />);
    expect(first.container.querySelector("video")!.className).toBe(laterCat); // no size difference
  });

  it("shows the still frame when the device asks for less motion", () => {
    const original = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }) as unknown as typeof window.matchMedia;
    try {
      const { container } = render(<ReadingCat size="large" document="receipt" />);
      expect(container.querySelector("video")).toBeNull();
      expect(container.querySelector("img")).toHaveAttribute("src", READING_CAT_STILL);
      expect(screen.getByRole("status")).toHaveTextContent("Minty is reading your receipt…");
    } finally {
      window.matchMedia = original;
    }
  });
});

describe("the scanning cat in the preview's place (the user, 2026-12-07)", () => {
  it("fills the slot with no margins, at least the preview's height, with the app's own sizes", () => {
    render(
      <ReadingCat size="large" document="invoice" place="preview" className="sm:min-h-[176px]" />,
    );
    const status = screen.getByRole("status");
    expect(status).toHaveClass("min-h-[156px]", "w-full", "sm:min-h-[176px]");
    expect(status).not.toHaveClass("mt-3");
    expect(status).toHaveTextContent("Minty is reading your invoice…");
  });
});

describe("the scanning cat after the first day, in the preview's place", () => {
  it("after the first day fills the preview the same way, saying Reading…", () => {
    const { container } = render(<ReadingCat size="small" document="receipt" place="preview" />);
    const status = screen.getByRole("status");
    expect(status).toHaveClass("min-h-[156px]", "w-full", "justify-center");
    expect(status).toHaveTextContent(/^Reading…$/);
    expect(container.querySelector("video")).toHaveClass("max-w-[240px]");
  });
});
