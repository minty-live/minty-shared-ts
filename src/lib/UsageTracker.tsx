"use client";

/**
 * Usage tracking in an app (see `./tracker.ts`): drawn once in the root layout, beside
 * `SessionExpiredHost`. Starts the tracker and sends a `page_view` (with its load time) and a `page_leave` per route, named by its
 * TEMPLATE (`/entity/[ref]/[slug]/petty-cash`), never the address itself. Also starts Back's
 * visit history (`./backLink`, v0.75), so every page of the app is recorded from the first.
 */

import { useParams, usePathname } from "next/navigation";
import { useEffect } from "react";

import { startVisitHistory } from "./backLink";
import {
  initTracker,
  routeTemplate,
  trackScreen,
  type Module,
  type TrackerConfig,
} from "./tracker";

export type UsageTrackerProps = TrackerConfig & {
  /** An app's own reading of a template (Payment Request's `[id]` = `new` -> `/new`). */
  screenFor?: (template: string, params: Record<string, string | string[] | undefined>) => string;
  /** The module a page belongs to, when the app is not a module (minty-web's settings tabs). */
  moduleFor?: (template: string) => Module | undefined;
  /** Templates whose screens the page names itself (a wizard's steps on one route). */
  manual?: (template: string) => boolean;
};

export function UsageTracker({ screenFor, moduleFor, manual, ...config }: UsageTrackerProps) {
  const pathname = usePathname();
  const params = useParams() as Record<string, string | string[] | undefined> | null;

  useEffect(() => {
    initTracker(config);
    // Back's own visit history, for browsers without the Navigation API (`./backLink`).
    startVisitHistory();
    // The config's functions read the app's state when a batch leaves; set once per page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const key = JSON.stringify(params ?? {});
  useEffect(() => {
    const raw = routeTemplate(pathname ?? "/", params ?? {});
    if (manual?.(raw)) return;
    const template = screenFor ? screenFor(raw, params ?? {}) : raw;
    trackScreen(template, moduleFor?.(template));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, key]);

  return null;
}
