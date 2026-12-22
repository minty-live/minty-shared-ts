"use client";

/**
 * The screen an app shows when a page crashed (Next's `app/error.tsx` and `app/global-error.tsx`,
 * the user, 2026-12-22): the house sentence and one Try again, in the Part 14 empty-state frame,
 * and the error recorded as a `js_error` (`props.source` = `boundary`, see `./tracker.ts`).
 *
 * `app/error.tsx`:        `export { ErrorScreen as default } from "@minty/shared/errorBoundary";`
 * `app/global-error.tsx`: the same inside the app's own `<html><body>` (it replaces the root
 * layout), with the app's global CSS imported.
 */

import { useEffect } from "react";

import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { HOUSE_FALLBACK } from "./errorCopy";
import { trackJsError } from "./tracker";

export const TRY_AGAIN = "Try again";

export function ErrorScreen({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  /** Next's re-render of the segment. */
  reset: () => void;
}) {
  useEffect(() => {
    trackJsError(error, "boundary");
  }, [error]);

  return (
    <main className="flex min-h-[60vh] w-full items-center justify-center">
      <EmptyState
        title={HOUSE_FALLBACK}
        action={
          <Button kind="primary" onClick={() => reset()}>
            {TRY_AGAIN}
          </Button>
        }
      />
    </main>
  );
}
