/**
 * The colours Stripe's Elements iframe draws in, read from the live page (2026-12-04).
 *
 * Stripe draws its card fields in a cross-origin iframe that cannot read our CSS variables, so
 * each app used to keep the roles written out as hex - Light only. Reading the computed roles off
 * <html> instead gives whichever theme the page is in (colors.css switches them), with no copy of
 * the palette to drift. Call it again when `useColorScheme()` changes and hand Stripe the new
 * appearance (Elements updates `appearance` in place; nothing remounts).
 *
 * Only in the browser: the roles exist once the app's stylesheet is loaded.
 */
import { useMemo } from "react";

import { useMounted } from "./clientValue";
import { useColorScheme, type ColorScheme } from "./colorScheme";

/** What each colour is, by role (@minty/shared/colors.css). */
export const STRIPE_ROLES = {
  textPrimary: "--color-text-primary",
  textSecondary: "--color-text-secondary",
  textMuted: "--color-text-muted",
  borderInput: "--color-border-input",
  borderFocus: "--color-border-focus",
  actionPrimary: "--color-action-primary",
  dangerInk: "--color-status-danger-ink",
  surface: "--color-surface-card",
} as const;

export type StripeRoleColours = Record<keyof typeof STRIPE_ROLES, string> & {
  /** border-focus at 18%: the focus glow the apps' own inputs draw. */
  focusGlow: string;
};

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m)
    throw new Error(
      `[stripeAppearance] ${STRIPE_ROLES.borderFocus} is not a #rrggbb colour: ${hex}`,
    );
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

/** The roles as the page draws them right now. Throws if one is missing (no stylesheet = a bug). */
export function stripeRoleColours(): StripeRoleColours {
  const style = getComputedStyle(document.documentElement);
  const read = (role: string) => {
    const value = style.getPropertyValue(role).trim();
    if (!value)
      throw new Error(`[stripeAppearance] ${role} is not set on <html> - is colors.css loaded?`);
    return value;
  };
  const colours = Object.fromEntries(
    Object.entries(STRIPE_ROLES).map(([key, role]) => [key, read(role)]),
  ) as Record<keyof typeof STRIPE_ROLES, string>;
  const [r, g, b] = hexToRgb(colours.borderFocus);
  return { ...colours, focusGlow: `rgb(${r} ${g} ${b} / 0.18)` };
}

/** Stripe's base theme for a scheme: its own dark ("night") under our dark roles. */
export function stripeTheme(scheme: ColorScheme): "stripe" | "night" {
  return scheme === "dark" ? "night" : "stripe";
}

/**
 * Stripe's `Appearance`, structurally (no `@stripe/stripe-js` dependency here): what the apps hand
 * `<Elements options={{ appearance }}>`.
 */
export type StripeAppearance = {
  theme: "stripe" | "night";
  labels?: "above" | "floating";
  variables?: Record<string, string>;
  rules?: Record<string, Record<string, string>>;
};

export type AppearanceFor = (
  colours: StripeRoleColours,
  theme: "stripe" | "night",
) => StripeAppearance;

/**
 * The card sheet's fields (onboarding's 01-D, which minty-web's sheet draws too): one form in both
 * apps, so one definition.
 */
export const sheetAppearance: AppearanceFor = (c, theme) => ({
  theme,
  variables: {
    fontFamily: "Inter, system-ui, -apple-system, sans-serif",
    fontSizeBase: "14px",
    colorBackground: c.surface,
    colorText: c.textPrimary,
    colorTextPlaceholder: c.textMuted,
    colorDanger: c.dangerInk,
    borderRadius: "8px",
    spacingUnit: "4px",
  },
  rules: {
    ".Input": { border: `1px solid ${c.borderInput}`, boxShadow: "none", padding: "12px 14px" },
    ".Input:focus": {
      border: `1px solid ${c.borderFocus}`,
      boxShadow: `0 0 0 3px ${c.focusGlow}`,
      outline: "none",
    },
    ".Label": { fontWeight: "600", fontSize: "13px", color: c.textPrimary },
  },
});

/**
 * The appearance for the scheme the page is in. Its identity changes only when the scheme does
 * (a new object every render would be a changed prop to Stripe), and Elements updates it in place,
 * so a half-typed card number survives the device switching to Dark. Undefined until mounted: the
 * roles are the browser's.
 */
export function useStripeAppearance(appearanceFor: AppearanceFor): StripeAppearance | undefined {
  const scheme = useColorScheme();
  const mounted = useMounted();
  return useMemo(
    () => (mounted ? appearanceFor(stripeRoleColours(), stripeTheme(scheme)) : undefined),
    [appearanceFor, mounted, scheme],
  );
}
