/**
 * The person's theme (the sidebar's top-right button, 2026-12-04): Auto - the device decides,
 * stored as "system" - or a Light / Dark override. No cookie = Auto.
 *
 * colors.css draws Dark wherever <html> carries `data-theme="dark"`. Who sets it:
 *   - before the first paint, `THEME_SCRIPT` (inline in each app's root layout, via
 *     `ThemeScript`): the saved choice, or the device's setting when the choice is System;
 *   - after that, `setThemeChoice` (the sidebar's button) and, on Auto, the device switching.
 *
 * The choice lives in one cookie, `minty_theme`, on `.dailyminty.com` (host-only elsewhere -
 * localhost, previews), so it follows the person across the four apps, which are separate
 * origins. Nothing is sent to an API: the cookie is read only by this code. No cookie = System.
 */
import { useSyncExternalStore } from "react";

export type ThemeChoice = "system" | "light" | "dark";
export const THEME_COOKIE = "minty_theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";
const ONE_YEAR = 60 * 60 * 24 * 365;

function isChoice(value: string | undefined): value is ThemeChoice {
  return value === "system" || value === "light" || value === "dark";
}

/** The saved choice; System when there is none (or it is not one of the three). */
export function readThemeChoice(): ThemeChoice {
  const raw = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${THEME_COOKIE}=`))
    ?.slice(THEME_COOKIE.length + 1);
  return isChoice(raw) ? raw : "system";
}

/** The cookie's domain: the shared parent in production and dev-*, host-only anywhere else. */
export function themeCookieDomain(hostname: string): string | null {
  return hostname === "dailyminty.com" || hostname.endsWith(".dailyminty.com")
    ? ".dailyminty.com"
    : null;
}

/** "light" or "dark" for a choice: System asks the device. */
export function resolveTheme(choice: ThemeChoice): "light" | "dark" {
  if (choice !== "system") return choice;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

export function applyTheme(choice: ThemeChoice): void {
  document.documentElement.setAttribute("data-theme", resolveTheme(choice));
}

const listeners = new Set<() => void>();

/** Save the choice (for every app), draw it now, and tell every mounted button. */
export function setThemeChoice(choice: ThemeChoice): void {
  const domain = themeCookieDomain(window.location.hostname);
  document.cookie =
    `${THEME_COOKIE}=${choice}; path=/; max-age=${ONE_YEAR}; SameSite=Lax` +
    (domain ? `; domain=${domain}` : "") +
    (window.location.protocol === "https:" ? "; Secure" : "");
  applyTheme(choice);
  for (const listener of listeners) listener();
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** The saved choice, re-rendering when it changes. Auto ("system") on the server and at hydration. */
export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribe, readThemeChoice, () => "system");
}

/**
 * Runs inline in <head> before anything paints, so a dark choice never flashes white. It also
 * follows the device while the choice is System. Kept small and self-contained (no imports); its
 * behaviour is tested against `readThemeChoice`/`resolveTheme` in __tests__/theme.test.ts.
 */
export const THEME_SCRIPT = `(function(){
var c=document.cookie.split("; ").find(function(x){return x.indexOf("${THEME_COOKIE}=")===0});
var v=c?c.slice(${THEME_COOKIE.length + 1}):"system";if(v!=="light"&&v!=="dark")v="system";
var m=window.matchMedia("${DARK_QUERY}");var d=document.documentElement;
var set=function(){var now=document.cookie.split("; ").find(function(x){return x.indexOf("${THEME_COOKIE}=")===0});
var w=now?now.slice(${THEME_COOKIE.length + 1}):"system";
d.setAttribute("data-theme",w==="dark"||(w!=="light"&&m.matches)?"dark":"light")};
d.setAttribute("data-theme",v==="dark"||(v==="system"&&m.matches)?"dark":"light");
m.addEventListener("change",set)})();`;

/**
 * The pre-paint script, for each app's root layout: `<html suppressHydrationWarning>` (the script
 * sets `data-theme` before React hydrates) and `<head><ThemeScript /></head>`.
 */
export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
}
