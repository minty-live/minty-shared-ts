import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "..", "colors.css"), "utf8");

// Dark from launch (owner, 2026-12-04; replaces D-24 "Light at launch"): drawn wherever <html>
// says `data-theme="dark"` (@minty/shared/theme sets it: the device, or the sidebar button's
// Light / Dark). The Light half is everything before the dark block.
const DARK_OPEN = /:root\[data-theme="dark"\]\s*\{/;
const darkStart = css.search(DARK_OPEN);
const light = darkStart < 0 ? css : css.slice(0, darkStart);
const dark = darkStart < 0 ? "" : css.slice(darkStart);

const declarations = (block: string) =>
  new Map([...block.matchAll(/^\s*(--[a-z0-9-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()]));

const primitives = declarations(light.slice(0, light.indexOf("@theme")));
const lightRoles = new Map(
  [...declarations(light.slice(light.indexOf("@theme")))].filter(([name]) =>
    name.startsWith("--color-"),
  ),
);
const darkRoles = declarations(dark);

/**
 * Roles that are deliberately the same in both themes: the Primary fill and its white label, the
 * brand and the module identities, the always-white paper, and Petty Cash's data marks, which read
 * on a dark card as they are.
 */
const SAME_IN_BOTH = new Set([
  "--color-brand-primary",
  "--color-action-primary",
  "--color-action-primary-hover",
  "--color-action-primary-pressed",
  "--color-action-on-primary",
  "--color-action-primary-glow",
  "--color-action-primary-ink",
  "--color-action-tick",
  "--color-module-payment",
  "--color-module-pettycash",
  "--color-surface-paper",
  "--color-pettycash-sales",
  "--color-calendar-today",
  "--color-calendar-weekend",
  "--color-chart-day",
  "--color-chart-day-label",
  "--color-chart-pie-1",
  "--color-chart-pie-2",
  "--color-chart-pie-3",
  "--color-chart-pie-4",
  "--color-chart-pie-5",
  "--color-chart-pie-6",
  "--color-chart-pie-7",
  "--color-chart-pie-other",
  "--color-tooltip-ok",
  "--color-tooltip-ok-strong",
  "--color-tooltip-bad",
]);

/** A role's colour in a theme, as #rrggbb (Dark falls back to the Light value, as the CSS does). */
function resolve(role: string, theme: "light" | "dark"): string {
  let value = (theme === "dark" && darkRoles.get(role)) || lightRoles.get(role);
  for (let hops = 0; value && hops < 8; hops++) {
    const ref = /^var\((--[a-z0-9-]+)\)$/.exec(value);
    if (!ref) break;
    value =
      (ref[1].startsWith("--color-") && theme === "dark" && darkRoles.get(ref[1])) ||
      lightRoles.get(ref[1]) ||
      primitives.get(ref[1]);
  }
  if (!value || !/^#[0-9a-f]{6}$/i.test(value))
    throw new Error(`${role} (${theme}) is not a hex: ${value}`);
  return value.toLowerCase();
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("colors.css", () => {
  it("defines every primitive a role points at - an undefined one draws nothing, silently", () => {
    // 2026-11-18: the Minty Action primitives went missing and every tick box lost its fill.
    const defined = new Set([...css.matchAll(/^\s*(--minty-[a-z0-9-]+):/gm)].map((m) => m[1]));
    const used = new Set([...css.matchAll(/var\((--minty-[a-z0-9-]+)\)/g)].map((m) => m[1]));
    expect([...used].filter((name) => !defined.has(name))).toEqual([]);
  });

  it("ticks a checked box in Minty Action #3cbcc3 (owner, 2026-11-18)", () => {
    expect(css).toMatch(/--color-action-tick:\s*var\(--minty-mint-action-500\)/);
    expect(css).toMatch(/--minty-mint-action-500:\s*#3cbcc3/);
  });

  it("writes the Petty Cash module name in amber #ea9713, never the dark #8a5606 (the user, 2026-11-23)", () => {
    expect(light).toMatch(/--color-module-pettycash-ink:\s*var\(--minty-main-warn\)/);
    expect(light).toMatch(/--minty-main-warn:\s*#ea9713/);
  });
});

describe("colors.css - Dark (owner, 2026-12-04; the device or the sidebar's theme button)", () => {
  it('draws Dark from <html data-theme="dark"> alone - one switch, set by @minty/shared/theme', () => {
    expect(darkStart).toBeGreaterThan(0);
    // System is resolved by the theme script, so the device setting never paints Dark on its own
    // (a Light choice on a dark device stays Light)
    expect(css).not.toMatch(/prefers-color-scheme/);
  });

  it("tells the browser the scheme drawn, so native controls (date pickers, scrollbars) follow", () => {
    expect(light).toMatch(/:root\s*\{[^}]*color-scheme:\s*light;/);
    expect(dark).toMatch(/^:root\[data-theme="dark"\]\s*\{\s*color-scheme:\s*dark;/);
  });

  it("gives every role a Dark value, unless it is the same in both themes on purpose", () => {
    const missing = [...lightRoles.keys()].filter(
      (role) => !darkRoles.has(role) && !SAME_IN_BOTH.has(role),
    );
    expect(missing).toEqual([]);
    // and a same-in-both role really has no Dark override (the list stays honest)
    expect([...SAME_IN_BOTH].filter((role) => darkRoles.has(role))).toEqual([]);
    // every Dark override names a role that exists in Light
    expect([...darkRoles.keys()].filter((role) => !lightRoles.has(role))).toEqual([]);
  });

  // WCAG 2.1 AA in Dark: every text role on the grounds it is drawn on.
  const AA_TEXT: Array<[string, string]> = [
    ["--color-text-primary", "--color-surface-card"],
    ["--color-text-primary", "--color-surface-page"],
    ["--color-text-primary", "--color-surface-raised"],
    ["--color-text-primary", "--color-surface-sunk"],
    ["--color-text-primary", "--color-state-hover"],
    ["--color-text-secondary", "--color-surface-card"],
    ["--color-text-secondary", "--color-surface-raised"],
    ["--color-text-muted", "--color-surface-card"],
    ["--color-text-muted", "--color-surface-raised"],
    ["--color-text-link", "--color-surface-raised"],
    ["--color-chart-label", "--color-surface-card"],
    ["--color-calendar-submitted-ink", "--color-calendar-submitted"],
    ["--color-calendar-missing-ink", "--color-calendar-missing"],
    ["--color-text-link", "--color-surface-card"],
    ["--color-action-secondary-text", "--color-surface-card"],
    ["--color-action-on-danger", "--color-action-danger"],
    ["--color-state-selected-ink", "--color-state-selected"],
    ["--color-status-success-ink", "--color-status-success-bg"],
    ["--color-status-warning-ink", "--color-status-warning-bg"],
    ["--color-status-danger-ink", "--color-status-danger-bg"],
    ["--color-status-info-ink", "--color-status-info-bg"],
    ["--color-status-neutral-ink", "--color-status-neutral-bg"],
    ["--color-status-progress-ink", "--color-status-progress-bg"],
    ["--color-module-payment-ink", "--color-module-payment-wash"],
    ["--color-module-pettycash-ink", "--color-module-pettycash-wash"],
    ["--color-accent-avatar-ink", "--color-accent-avatar-bg"],
    ["--color-quick-purple", "--color-quick-purple-bg"],
    ["--color-quick-orange", "--color-quick-orange-bg"],
    ["--color-tint-blue-ink", "--color-tint-blue-bg"],
    ["--color-tint-orange-ink", "--color-tint-orange-bg"],
    ["--color-tint-blue-ink", "--color-tint-blue-wash"],
    ["--color-tint-orange-ink", "--color-tint-orange-wash"],
    ["--color-tint-purple-ink", "--color-tint-purple-wash"],
    ["--color-text-link", "--color-tint-teal-bg"],
  ];
  it.each(AA_TEXT)("reads %s on %s at AA (4.5:1) in Dark", (ink, ground) => {
    expect(contrast(resolve(ink, "dark"), resolve(ground, "dark"))).toBeGreaterThanOrEqual(4.5);
  });

  const AA_UI: Array<[string, string]> = [
    ["--color-border-input", "--color-surface-card"],
    ["--color-border-focus", "--color-surface-card"],
    ["--color-border-selected", "--color-surface-card"],
    ["--color-action-secondary-border", "--color-surface-card"],
    // Petty Cash's Sales History bars: 1.70:1 in the grey Dark (2026-12-04), fixed by the navy
    ["--color-chart-bar", "--color-surface-card"],
    ["--color-scrollbar-thumb-hover", "--color-scrollbar-track"],
    // an input's edge on a sunk panel (2026-12-07)
    ["--color-border-input", "--color-surface-sunk"],
  ];
  it.each(AA_UI)("draws %s on %s at 3:1 in Dark", (line, ground) => {
    expect(contrast(resolve(line, "dark"), resolve(ground, "dark"))).toBeGreaterThanOrEqual(3);
  });

  it("keeps the Primary CTA's white label in both themes (D-02; the owner's 2.29:1 exception)", () => {
    expect(resolve("--color-action-on-primary", "dark")).toBe("#ffffff");
    expect(resolve("--color-action-primary", "dark")).toBe(
      resolve("--color-action-primary", "light"),
    );
  });

  it("keeps the always-white paper white in Dark (PDF and invoice pages)", () => {
    expect(resolve("--color-surface-paper", "dark")).toBe("#ffffff");
  });

  it("frosts a dialog's backdrop in the page's navy in Dark, white in Light", () => {
    expect(lightRoles.get("--color-overlay-frost")).toMatch(/^rgb\(255 255 255 \/ 0\.6\)$/);
    expect(darkRoles.get("--color-overlay-frost")).toMatch(/^rgb\(10 26 33 \/ 0\.6\)$/);
  });
});
