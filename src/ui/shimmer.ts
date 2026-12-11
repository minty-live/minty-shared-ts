import type { CSSProperties } from "react";

/**
 * The reflection that sweeps across a surface every 4 s (onboarding's Auto Fill nudge; drawn with
 * `animate-minty-shimmer` on an `absolute inset-0` span, hidden under reduced motion). The band is
 * `color` at its peak, fading to nothing either side.
 */
export function shimmerBand(color: string, peak = 50): CSSProperties {
  const at = (pct: number) => `color-mix(in oklab, ${color} ${pct}%, transparent)`;
  return {
    backgroundImage: `linear-gradient(105deg, transparent 28%, ${at(Math.round(peak * 0.44))} 40%, ${at(peak)} 50%, ${at(Math.round(peak * 0.44))} 60%, transparent 72%)`,
    backgroundSize: "250% 100%",
    backgroundRepeat: "no-repeat",
    backgroundPosition: "160% 0",
  };
}

/** The teal reflection: the read button's, and the upload box's white tile (the user, 2026-12-11). */
export const SHIMMER_BAND = shimmerBand("var(--color-border-focus)");

/** The upload box's tile: the Beta pill's blue, as its badge (the user, 2026-12-11; teal before). */
export const SHINE_BAND = shimmerBand("var(--color-status-info-ink)", 55);

/** A white reflection, for a teal surface (`action-on-primary`, white in both themes). */
export const SHIMMER_BAND_LIGHT = shimmerBand("var(--color-action-on-primary)", 80);

/** The upload box's sparkle badge: the Beta pill's blue (the user, 2026-12-11, option 4). */
export const SHINE_BAND_BETA = shimmerBand("var(--color-status-info-ink)", 85);
