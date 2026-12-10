/**
 * AI reading is Beta (the user, 2026-11-26): a small Info pill (the status pill's blue) on the AI
 * caution and, since 2026-12-10, after the upload box's title while a reader can read (it was on
 * the "Read with Minty" button, which went). Text, never colour alone.
 */

import { TONE_CLASS } from "./statusTone";

export const BETA_LABEL = "Beta";

export function BetaPill({
  hidden = false,
  className = "",
}: {
  /** Hidden from assistive tech where the text around it already says it (a button's name). */
  hidden?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden={hidden || undefined}
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-semibold leading-4 whitespace-nowrap ${TONE_CLASS.info}${className ? ` ${className}` : ""}`}
    >
      {BETA_LABEL}
    </span>
  );
}
