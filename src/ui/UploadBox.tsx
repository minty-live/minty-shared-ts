"use client";

/**
 * The upload box (the user's design, 2026-12-10; Petty Cash's Add New Expense first): a light-teal
 * dashed box, left-aligned - a white tile with an upload arrow, the title ("Upload a receipt"),
 * while a reader can read the sentence saying so with a sparkle on the tile, then "Browse files or
 * drag and drop · <formats>". One look for every upload box in Petty Cash and Payment Request.
 * v0.64 (the user, 2026-12-10): with the sentence, a Beta pill after the title and the sparkle
 * twinkling; the apps' "Read with Minty" button is gone (attaching here already reads).
 * v0.64.1 (the user, 2026-12-11: "with reflection like before ... have this whole thing sparkle"):
 * the old button's reflection sweeps the tile and, white and in step, the badge
 * (`animate-minty-shine`: slower across the small tile than the button's, every 3 s). v0.64.3 (the
 * user, 2026-12-11): the tile's and the badge's reflections are the Beta pill's blue (teal and
 * white before), so the two flash as one; the arrow stays link teal.
 *
 * The whole box is the button: a click, Enter or Space calls `onOpen` (the app opens its own file
 * input, which it keeps - Petty Cash's stays in the page while the box is hidden); files dropped
 * on it go to `onDrop`. A drag of anything but files is ignored. `children` are drawn inside the
 * box (an app's hidden input may sit there).
 *
 * Styled only with the semantic roles of `@minty/shared/tokens.css`, so Light and Dark follow.
 */

import { SHINE_BAND, SHINE_BAND_BETA } from "./shimmer";
import {
  useId,
  useState,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
  type Ref,
} from "react";

import { BetaPill } from "./BetaPill";

/** The sparkle on the tile while a reader can read - the reader's own (`reader/pieces.tsx`). */
const SPARKLE = "M12 2l2.4 6.2L21 10l-6.6 1.8L12 18l-2.4-6.2L3 10l6.6-1.8L12 2z";
const UPLOAD_ARROW =
  "M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5M5 15v2.5A2.5 2.5 0 007.5 20h9a2.5 2.5 0 002.5-2.5V15";

const isFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");

export function UploadBox({
  title,
  mintyText = null,
  formats,
  invalid = false,
  disabled = false,
  onOpen,
  onDrop,
  labelledBy,
  describedBy,
  hintId,
  boxRef,
  children,
}: {
  /** "Upload a receipt", "Upload an invoice", "Upload bank slips". */
  title: string;
  /** What Minty does with the file - only while a reader can read; with it the tile's sparkle. */
  mintyText?: string | null;
  /** "PDF, JPG, PNG, HEIC up to 10MB". */
  formats: string;
  /** A required file is missing or was refused: the danger border and wash. */
  invalid?: boolean;
  /** Nothing opens or is dropped (an upload is being sent). */
  disabled?: boolean;
  onOpen: () => void;
  onDrop: (files: File[]) => void;
  /** The box's name: its field's label; the title is the name without one. */
  labelledBy?: string;
  describedBy?: string;
  /** The id of the "Browse files … formats" line, for a field's aria-describedby. */
  hintId?: string;
  boxRef?: Ref<HTMLDivElement>;
  children?: ReactNode;
}) {
  const [dragging, setDragging] = useState(false);
  const ownId = useId();
  const titleId = `${ownId}-title`;
  const formatsId = hintId ?? `${ownId}-formats`;

  let look: string;
  if (dragging) look = "border-solid border-border-focus bg-state-selected";
  else if (invalid) look = "border-dashed border-action-danger bg-status-danger-bg";
  else look = "border-dashed border-border-focus/60 bg-state-selected hover:border-border-focus";

  return (
    <div
      ref={boxRef}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled || undefined}
      aria-labelledby={labelledBy ?? titleId}
      aria-describedby={describedBy ?? formatsId}
      data-dragging={dragging || undefined}
      onClick={() => {
        if (!disabled) onOpen();
      }}
      onKeyDown={(e) => {
        if (disabled || e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      onDragEnter={(e) => {
        e.preventDefault();
        if (!disabled && isFiles(e)) setDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled && isFiles(e)) {
          setDragging(true);
          e.dataTransfer.dropEffect = "copy";
        }
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (disabled) return;
        const files = Array.from(e.dataTransfer.files);
        if (files.length > 0) onDrop(files);
      }}
      className={`relative flex min-w-0 cursor-pointer items-center gap-4 rounded-xl border-2 p-4 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-border-focus sm:gap-5 sm:p-6 ${look} ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
    >
      <span className="relative shrink-0" aria-hidden="true">
        <span className="relative isolate flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-border-subtle bg-surface-card shadow-sm sm:h-16 sm:w-16">
          {/* the reflection sweeps the tile while a reader can read (the user, 2026-12-11) */}
          {mintyText ? <Shine style={SHINE_BAND} /> : null}
          <svg
            data-testid="upload-box-arrow"
            className="h-6 w-6 text-text-link"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={UPLOAD_ARROW} />
          </svg>
        </span>
        {mintyText ? (
          <span
            data-testid="upload-box-sparkle"
            className="absolute -right-2 -top-2 isolate flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-action-primary"
          >
            <Shine style={SHINE_BAND_BETA} />
            {/* the AI mark twinkles (the user, 2026-12-10: "make it blink/animate"); still for
                anyone who turns motion off */}
            <svg
              data-testid="upload-box-sparkle-mark"
              className="h-3.5 w-3.5 animate-minty-sparkle text-action-on-primary motion-reduce:animate-none"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d={SPARKLE} />
            </svg>
          </span>
        ) : null}
      </span>
      <span className="block min-w-0 flex-1">
        {/* Beta after the title while a reader can read (the user, 2026-12-10; it was on the "Read
            with Minty" button, which went) - outside the title's id, so the box's name stays the title */}
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span id={titleId} className="font-semibold text-text-primary">
            {title}
          </span>
          {mintyText ? <BetaPill /> : null}
        </span>
        {mintyText ? (
          <span className="mt-1 block text-sm text-text-secondary">{mintyText}</span>
        ) : null}
        <span id={formatsId} className="mt-1 block text-sm text-text-muted">
          <span className="font-semibold text-text-link">Browse files</span> or drag and drop ·{" "}
          {formats}
        </span>
      </span>
      {children}
    </div>
  );
}

/** A reflection sweeping its parent every 3 s, in step with the others; none under reduced motion. */
function Shine({ style }: { style: CSSProperties }) {
  return (
    <span
      data-shimmer
      aria-hidden="true"
      style={style}
      className="pointer-events-none absolute inset-0 -z-10 animate-minty-shine motion-reduce:hidden"
    />
  );
}
