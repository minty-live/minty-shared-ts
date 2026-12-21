"use client";

/**
 * The full-screen "Publishing to Xero" overlay (v0.72) - one for Payment Request and Petty Cash
 * (the user, 2026-12-21). Petty Cash's came from Flask's `#publishingOverlay`; Payment Request had
 * only a busy button. While a publish runs the page is covered: a spinner, the label, a bar and
 * "Please do not close or navigate away.". The bar is:
 *
 * - `indeterminate` - one request with no real progress to tell (a single payment request);
 * - `percent` - Petty Cash's polled publish, with its NN%;
 * - `count` - several publishes at once, "3 of 8 published".
 *
 * Nothing closes it while it runs (no Escape, no scrim click): the caller closes it when the
 * publish ends. `slow` turns it into the "still going" question with Close and Check again
 * (Petty Cash after its three-minute cap). Portal to `body`, the shared scroll lock, focus moved
 * inside. Colours are the semantic tokens of `colors.css` only, and type and shadow are plain
 * Tailwind, so an app that loads the colours without `tokens.css` (Payment Request) draws it the same.
 */

import { createPortal } from "react-dom";
import { useEffect, useId, useRef } from "react";

import { pushAppScrollLock } from "../lib/scrollLock";
import { Button } from "./Button";

export type PublishingProgress =
  | { kind: "indeterminate" }
  | { kind: "percent"; value: number }
  | { kind: "count"; done: number; total: number };

export type PublishingSlow = {
  title: string;
  message: string;
  onCheck: () => void;
  onClose: () => void;
};

export const PUBLISHING_HINT = "Please do not close or navigate away.";

export function PublishingOverlay({
  open,
  label,
  progress,
  slow,
  zIndex = 400,
}: {
  open: boolean;
  label: string;
  progress: PublishingProgress;
  slow?: PublishingSlow;
  /** Above `Modal` (300) and `Drawer` (250): a publish may start from inside one. */
  zIndex?: number;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const check = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!open) return;
    const release = pushAppScrollLock();
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.focus();
    // Escape belongs to nothing underneath while a publish runs.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") e.stopPropagation();
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      release();
      opener?.focus();
    };
  }, [open]);

  const isSlow = Boolean(slow);
  useEffect(() => {
    if (open && isSlow) check.current?.focus();
  }, [open, isSlow]);

  if (!open || typeof document === "undefined") return null;

  const value =
    progress.kind === "percent"
      ? Math.max(0, Math.min(100, Math.round(progress.value)))
      : progress.kind === "count"
        ? progress.done
        : undefined;
  const max = progress.kind === "count" ? progress.total : 100;
  const countText =
    progress.kind === "count" ? `${progress.done} of ${progress.total} published` : undefined;
  const width =
    progress.kind === "indeterminate"
      ? 100
      : progress.kind === "count"
        ? progress.total > 0
          ? (progress.done / progress.total) * 100
          : 0
        : (value ?? 0);

  return createPortal(
    <div
      className="fixed inset-0 flex items-center justify-center bg-overlay-scrim p-4"
      style={{ zIndex }}
      role="presentation"
    >
      <div
        ref={panel}
        role={slow ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={slow ? descId : undefined}
        tabIndex={-1}
        className="flex w-[320px] max-w-full min-w-0 flex-col items-center rounded-xl bg-surface-raised p-8 text-center shadow-xl outline-none"
      >
        {slow ? (
          <>
            <h2 id={titleId} className="mb-3 text-base font-semibold text-text-primary">
              {slow.title}
            </h2>
            <p id={descId} className="mb-6 text-sm text-text-secondary">
              {slow.message}
            </p>
            <div className="flex w-full gap-3 [&>*]:flex-1">
              <Button kind="secondary" onClick={slow.onClose}>
                Close
              </Button>
              <Button ref={check} kind="primary" onClick={slow.onCheck}>
                Check again
              </Button>
            </div>
          </>
        ) : (
          <>
            <span
              className="mb-4 size-10 shrink-0 animate-spin rounded-full border-4 border-border-subtle border-t-action-primary motion-reduce:animate-none"
              aria-hidden
            />
            <span
              id={titleId}
              role="status"
              className="mb-3 text-base font-semibold text-text-primary"
            >
              {label}
            </span>
            <div
              className="mb-2 h-3 w-full overflow-hidden rounded-full bg-surface-sunk"
              role="progressbar"
              aria-label="Publishing progress"
              aria-valuemin={progress.kind === "indeterminate" ? undefined : 0}
              aria-valuemax={progress.kind === "indeterminate" ? undefined : max}
              aria-valuenow={value}
              aria-valuetext={countText}
            >
              <div
                className={`h-3 rounded-full bg-action-primary transition-all duration-500 ease-out${progress.kind === "indeterminate" ? " animate-pulse motion-reduce:animate-none" : ""}`}
                style={{ width: `${width}%` }}
              />
            </div>
            {progress.kind === "percent" ? (
              <span className="text-sm font-medium text-text-secondary">{value}%</span>
            ) : countText ? (
              <span className="text-sm font-medium text-text-secondary">{countText}</span>
            ) : null}
            <p className="mt-3 text-xs text-text-muted">{PUBLISHING_HINT}</p>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
