/**
 * The colour scheme the page is drawing in (owner, 2026-12-04). CSS needs none of this - every
 * role switches in colors.css on `<html data-theme="dark">` - but a few things are drawn outside
 * our CSS and must be told: Stripe's card iframe above all (`stripeAppearance`).
 *
 * It reads that attribute, which `@minty/shared/theme` keeps: the person's Light / Dark choice,
 * or the device's setting on System. It re-renders when the attribute changes - the choice in
 * the sidebar, or the device switching while on System.
 *
 * An external store (the `tucked.ts` pattern): the snapshot is a string, so there is nothing to
 * cache, and the server's answer is Light - the first paint of a client-only widget like Stripe's.
 */
import { useSyncExternalStore } from "react";

export type ColorScheme = "light" | "dark";

export function readColorScheme(): ColorScheme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function readOnServer(): ColorScheme {
  return "light";
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

/** The scheme now, re-rendering when it changes. */
export function useColorScheme(): ColorScheme {
  return useSyncExternalStore(subscribe, readColorScheme, readOnServer);
}
