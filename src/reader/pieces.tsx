/**
 * The document reader's pieces in the classic look (every app's `main`/`development`): the teal
 * "Reading..." box, the line under a suggested field with Clear, the grey note offering a different
 * reading, and the one quiet failure line. Lifted from minty-petty-cash-web's ReceiptReader.tsx
 * (Flask's classic page before it), in the Part 13 colour roles from `colors.css` (one palette
 * for every app, owner 2026-11-18). Each app passes its own words. Text read off a document is drawn as
 * text, never as markup.
 */

import { TONE_CLASS } from "../ui/statusTone";
import { outlineOf, type ReaderState } from "./core";

/**
 * AI reading is Beta (the user, 2026-11-26): a small Info pill (the status pill's blue) on the
 * read button and on the caution. Text, never colour alone.
 */
export const BETA_LABEL = "Beta";

function BetaPill({ hidden = false, className = "" }: { hidden?: boolean; className?: string }) {
  return (
    <span
      aria-hidden={hidden || undefined}
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-semibold leading-4 whitespace-nowrap ${TONE_CLASS.info}${className ? ` ${className}` : ""}`}
    >
      {BETA_LABEL}
    </span>
  );
}

/** The ring on a field holding an untouched suggestion (Flask's teal ring, in the Part 13 selected border). */
export const SUGGESTED_RING = "ring-2 ring-border-selected ring-offset-1";

/** A field a read left empty (the user, 2026-11-25): red, a warning only - saving is never blocked by it. */
export const EMPTY_RING = "ring-2 ring-action-danger ring-offset-1";

/** A suggestion to look at again (the user, 2026-11-25): the orange "Please check" outline. */
export const CHECK_RING = "ring-2 ring-status-warning-ink ring-offset-1";

/** The line under a field outlined orange. */
export const PLEASE_CHECK = "Please check";

/** The line under every AI-suggested field, teal or orange (the user, 2026-12-10). */
export const AI_SUGGESTED_CHECK = "AI suggested. Please check.";

const RINGS = { empty: EMPTY_RING, check: CHECK_RING, suggested: SUGGESTED_RING } as const;

/** The ring for a field's outline (`outlineOf`), or "". */
export function outlineRing<V, F extends string>(state: ReaderState<V, F>, field: F): string {
  const outline = outlineOf(state, field);
  return outline ? RINGS[outline] : "";
}

/** While the document is read (QA found 12px grey text was missed; the wait is seconds). */
export function ReadingNotice({ title, detail }: { title: string; detail: string }) {
  return (
    <div
      role="status"
      className="mb-1 mt-3 flex items-center gap-3 rounded-[12px] border border-border-selected bg-state-selected px-4 py-3"
    >
      <svg
        className="h-5 w-5 shrink-0 animate-spin text-text-link"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
      </svg>
      <div className="min-w-0">
        <p className="text-sm font-medium text-text-link">{title}</p>
        <p className="text-xs text-text-muted">{detail}</p>
      </div>
    </div>
  );
}

/** The band that sweeps across the read button (onboarding's Auto Fill nudge, `minty-shimmer`). */
const SHIMMER_BAND = {
  backgroundImage:
    "linear-gradient(105deg, transparent 28%, color-mix(in oklab, var(--color-border-focus) 22%, transparent) 40%, color-mix(in oklab, var(--color-border-focus) 50%, transparent) 50%, color-mix(in oklab, var(--color-border-focus) 22%, transparent) 60%, transparent 72%)",
  backgroundSize: "250% 100%",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "160% 0",
};

/**
 * "Read with Minty" (the user, 2026-12-07): the second way into a read, beside attaching a file in
 * the box (which still reads at once, 2026-11-26). The form makes it open the same file picker, so
 * a file picked through it is attached and read exactly as one picked in the box. Drawn as
 * onboarding's Auto Fill button: white with a 2px mint edge, radius 12, the Minty mark, the label
 * and a sparkle, mint with white ink on hover, and a light band sweeping across every 4 s (none
 * while disabled, none under reduced motion); the Beta pill after the label (the user,
 * 2026-11-26). 44px tall, `type="button"` - it never submits.
 */
export function ReadButton({
  label,
  onClick,
  disabled = false,
  describedBy,
  markSrc = "/minty-mark.png",
  className = "",
}: {
  label: string;
  onClick: () => void;
  /** A read is running, or the company's AI reads are used up (owner, 2026-11-18). */
  disabled?: boolean;
  /** The id of the reason beside a disabled button (`AllowanceNote`; nothing while open). */
  describedBy?: string;
  /** The Minty mark's address; both apps serve `/minty-mark.png`. */
  markSrc?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-describedby={describedBy}
      className={`group relative isolate inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 overflow-hidden rounded-[12px] border-2 border-action-primary bg-surface-card py-1.5 pl-2 pr-3 text-left text-sm font-bold text-action-secondary-text transition-colors hover:bg-action-primary hover:text-action-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus disabled:cursor-not-allowed disabled:border-border-default disabled:bg-action-disabled disabled:text-text-disabled${className ? ` ${className}` : ""}`}
    >
      {disabled ? null : (
        <span
          data-shimmer
          aria-hidden="true"
          style={SHIMMER_BAND}
          className="pointer-events-none absolute inset-0 -z-10 animate-minty-shimmer group-hover:hidden motion-reduce:hidden"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element -- a packaged component cannot use next/image's loader config */}
      <img
        src={markSrc}
        alt=""
        className="h-7 w-7 shrink-0 rounded-full object-contain transition-[filter] group-hover:brightness-0 group-hover:invert group-disabled:opacity-50 group-disabled:grayscale"
      />
      <span className="min-w-0 break-words">{label}</span>
      <svg
        className="h-4 w-4 shrink-0 animate-minty-sparkle text-action-primary group-hover:text-action-on-primary group-disabled:animate-none group-disabled:text-text-disabled motion-reduce:animate-none"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M12 2l2.4 6.2L21 10l-6.6 1.8L12 18l-2.4-6.2L3 10l6.6-1.8L12 2z" />
      </svg>
      {/* hidden from the button's name, which stays the label; the caution reads "Beta" */}
      <BetaPill hidden className="group-disabled:opacity-60" />
    </button>
  );
}

/**
 * Under a suggested field: the sparkle, the app's "<Field> suggested" text, and Clear. Its id goes
 * in the field's aria-describedby, so the line is read with the field. `tone="check"`: the field
 * is outlined orange, and the line is in the warning ink (the user, 2026-11-25).
 */
/** The suggestion line's Confirm (the owner, 2026-12-02): on an amber "Please check" line only. */
export const CONFIRM_LABEL = "Confirm";

/** Clear and Confirm on a suggestion line: underlined words, 44px to tap through the ::before. */
const LINE_ACTION =
  "relative cursor-pointer whitespace-nowrap font-medium underline before:absolute before:-inset-x-2 before:-top-1 before:-bottom-5 hover:no-underline";

export function SuggestedLine({
  id,
  text,
  clearLabel,
  onClear,
  tone = "suggested",
  onConfirm,
  confirmLabel = CONFIRM_LABEL,
  confirmInField = false,
}: {
  id: string;
  text: string;
  clearLabel: string;
  onClear: () => void;
  tone?: "suggested" | "check";
  /**
   * Confirm (the owner, 2026-12-02), drawn as Clear is - under the sentence on a phone, at the
   * line's end from sm: the suggestion is right, the form keeps the value and drops the marking
   * (`confirmed`). Forms give it to amber `check` lines only (the unsure reads). Without it, none.
   */
  onConfirm?: () => void;
  /** Confirm's accessible name - a field's own ("Confirm the amount"), never the form's submit. */
  confirmLabel?: string;
  /**
   * The form draws Confirm itself, inside the input (`InFieldConfirm`, the user, 2026-12-10): the
   * line keeps the sentence and Clear only. For text fields; selects keep Confirm on the line.
   */
  confirmInField?: boolean;
}) {
  const ink = tone === "check" ? "text-status-warning-ink" : "text-text-link";
  // The sparkle stays at the start and the sentence wraps beside it, with Clear after its last word
  // (the user, 2026-11-25: on a phone the sparkle and Clear each took a line of their own). Clear's
  // 44px tap area is its ::before - 4px up, so it never covers the field above, 20px down.
  return (
    <div className={`mt-1.5 flex items-start gap-x-1.5 text-sm ${ink}`}>
      <svg
        className="mt-0.5 h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M12 2l2.4 6.2L21 10l-6.6 1.8L12 18l-2.4-6.2L3 10l6.6-1.8L12 2z" />
      </svg>
      <div className="min-w-0 flex-1 sm:flex sm:items-start sm:gap-x-3">
        <p className="min-w-0 break-words">
          <span id={id}>{text}</span>{" "}
          <button type="button" onClick={onClear} aria-label={clearLabel} className={LINE_ACTION}>
            Clear
          </button>
        </p>
        {onConfirm && !confirmInField ? (
          // Clear's design (the owner, 2026-12-02): its own line under the sentence on a phone,
          // the line's end from sm
          <button
            type="button"
            onClick={onConfirm}
            aria-label={confirmLabel}
            className={`${LINE_ACTION} sm:ml-auto`}
          >
            {CONFIRM_LABEL}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Confirm inside a text input, at its right edge (the user, 2026-12-10: expense and add payment).
 * Put it in a `relative` wrapper around the input and give the input `IN_FIELD_CONFIRM_PADDING`
 * while it shows. The 44px tap area is its ::before, kept inside the input's own height.
 */
export const IN_FIELD_CONFIRM_PADDING = "pr-24";

export function InFieldConfirm({
  onConfirm,
  confirmLabel = CONFIRM_LABEL,
}: {
  onConfirm: () => void;
  confirmLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={(event) => {
        // inside a field that opens something on a tap (a date's picker): Confirm only confirms
        event.stopPropagation();
        onConfirm();
      }}
      aria-label={confirmLabel}
      className="absolute right-3 top-1/2 z-10 -translate-y-1/2 cursor-pointer whitespace-nowrap text-sm font-medium text-status-warning-ink underline before:absolute before:-inset-x-2 before:-inset-y-3 hover:no-underline"
    >
      {CONFIRM_LABEL}
    </button>
  );
}

/** The grey note with one action: the document reads something else, or names an unknown supplier. */
export function ReaderNote({
  text,
  action,
  onAction,
}: {
  text: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <div className="mt-2 rounded-[8px] border border-border-default bg-surface-sunk px-3 py-2.5 text-sm">
      <p className="break-words text-text-secondary">{text}</p>
      <button
        type="button"
        onClick={onAction}
        className="mt-1 min-h-11 cursor-pointer break-words text-left font-medium text-text-link underline hover:no-underline"
      >
        {action}
      </button>
    </div>
  );
}

/**
 * The one quiet failure line (owner, 2026-11-04): a started read came back with nothing - Part 11's
 * issue then action, e.g. "I couldn't read this receipt. Enter the details yourself." Polite, never
 * an alert: the form works as it did.
 */
export function ReadFailedLine({ text }: { text: string }) {
  return (
    <p role="status" className="mb-1 mt-3 break-words text-sm text-text-secondary">
      {text}
    </p>
  );
}

/**
 * Why a read came back with nothing, and what to do (the user, 2026-11-26): the sentence
 * (`readFailureText`), "Try again" while the document has tries left (`useDocumentReader`'s
 * `canRetry`), and "Fill in manually", which puts the message away. A status, never an alert - the
 * form works as before. The "Reading..." notice is gone by then (it shows only while reading).
 */
export function ReadFailedNotice({
  text,
  onRetry,
  onManual,
}: {
  text: string;
  /** Omitted when no try is left or a try cannot help (too large, not available). */
  onRetry?: () => void;
  onManual: () => void;
}) {
  return (
    <div
      role="status"
      className="mb-1 mt-3 rounded-[12px] border border-border-default bg-surface-sunk px-4 py-3"
    >
      <p className="break-words text-sm text-text-secondary">{text}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-[12px] border border-action-secondary-border bg-surface-card px-4 text-sm font-semibold text-action-secondary-text hover:bg-state-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
          >
            {TRY_AGAIN}
          </button>
        ) : null}
        <button
          type="button"
          onClick={onManual}
          className="min-h-11 cursor-pointer text-left text-sm font-medium text-text-link underline hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
        >
          {FILL_IN_MANUALLY}
        </button>
      </div>
    </div>
  );
}

export const TRY_AGAIN = "Try again";
export const FILL_IN_MANUALLY = "Fill in manually";

/**
 * The owner's caution, in both apps (Petty Cash expense, Payment Request bill): under the fields
 * once a read has filled any, until the line is saved. One sentence since 2026-11-23 (owner) - the
 * "check every field" and exchange-rate sentences are gone. In secondary ink (the user, 2026-12-07;
 * amber 2026-11-23 to 12-07), not an alert, with the Beta pill before it (the user, 2026-11-26); the form
 * puts its id in the save button's aria-describedby so it is read there.
 */
export const AI_CAUTION = "AI suggestions may be inaccurate.";

export function AiCaution({ id }: { id: string }) {
  // The Beta pill sits beside the sentence, outside its id, so the form's description stays the sentence.
  return (
    // Inline, so on a phone the sentence wraps beside the pill rather than under it.
    <div className="mb-1 mt-3 break-words text-sm">
      <BetaPill className="mr-2 align-[1px]" />
      <span id={id} className="text-sm text-text-secondary">
        {AI_CAUTION}
      </span>
    </div>
  );
}
