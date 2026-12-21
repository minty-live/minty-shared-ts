/**
 * A page's lines in the cat's pop-up. The launcher is mounted once, in the app's layout, but an
 * action belongs to a page (minty-web's entity list adds "Create company"), and a layout cannot
 * hear from a page below it - so the page registers its lines here while it is mounted, the same
 * module-level store shape as `../lib/viewer.ts`.
 *
 * Snapshots are cached arrays: `useSyncExternalStore` compares by reference.
 */

import { useEffect, useSyncExternalStore, type ReactNode } from "react";

/**
 * An extra line in the cat's pop-up: a link (`href`; `newTab` opens it in a new tab - for a page
 * outside the app) or a callback (`onSelect`).
 */
export type ContactAction = {
  id: string;
  label: string;
  icon?: "add" | "calendar" | "chat" | "faq";
} & (
  | { href: string; newTab?: boolean; onSelect?: never }
  | { onSelect: () => void; href?: never; newTab?: never }
);

const registered = new Map<symbol, ContactAction[]>();
let snapshot: ContactAction[] = [];
const listeners = new Set<() => void>();

function publish() {
  snapshot = Array.from(registered.values()).flat();
  for (const listener of listeners) listener();
}

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
};

const EMPTY: ContactAction[] = [];

/** Every page's registered lines, in mount order. */
export function useRegisteredContactActions(): ContactAction[] {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => EMPTY,
  );
}

/**
 * Put `actions` in the cat's pop-up while the calling component is mounted. Pass a stable array
 * (module-level, or `useMemo`): a new one each render re-registers it each render.
 */
export function useContactActions(actions: ContactAction[]): void {
  useEffect(() => {
    const key = Symbol("contact-actions");
    registered.set(key, actions);
    publish();
    return () => {
      registered.delete(key);
      publish();
    };
  }, [actions]);
}

/**
 * A page's tip, said by Minty in a speech bubble beside the cat - or beside its tab when the cat is
 * tucked (user, 2026-12-21: the Opening Balance step's info box moved there). Open on arrival, no
 * close of its own; the cat's usual pop-up takes its place while open. One at a time: the page
 * mounted last wins.
 */
const tips = new Map<symbol, ReactNode>();
let tipSnapshot: ReactNode = null;

function publishTip() {
  const all = Array.from(tips.values());
  tipSnapshot = all.length ? all[all.length - 1] : null;
  for (const listener of listeners) listener();
}

/** The tip of the page mounted last, or null. */
export function useRegisteredContactTip(): ReactNode {
  return useSyncExternalStore(
    subscribe,
    () => tipSnapshot,
    () => null,
  );
}

/**
 * Have Minty say `tip` while the calling component is mounted; null says nothing. Pass a stable
 * value (a string, or a `useMemo`'d node): a new one each render re-registers it each render.
 */
export function useContactTip(tip: ReactNode): void {
  useEffect(() => {
    if (tip === null || tip === undefined || tip === false) return;
    const key = Symbol("contact-tip");
    tips.set(key, tip);
    publishTip();
    return () => {
      tips.delete(key);
      publishTip();
    };
  }, [tip]);
}

/** Test seam: forget every registration, lines and tips. */
export function _resetContactActionsForTests(): void {
  registered.clear();
  tips.clear();
  tipSnapshot = null;
  publish();
}
