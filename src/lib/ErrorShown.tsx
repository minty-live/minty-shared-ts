"use client";

/**
 * Records that an error message is on screen (an `error_shown` row, see `./tracker.ts`): drawn by
 * `InlineAlert` / `PageBanner` (Danger) and `Field` (an error), once per code while it shows.
 * Its code or key only, never its words; the failed call's request id when there was one.
 */

import { useEffect } from "react";

import { trackError } from "./tracker";

export function ErrorShown({ code, requestId }: { code: string; requestId?: string | null }) {
  useEffect(() => {
    trackError(code, { requestId });
  }, [code, requestId]);
  return null;
}
