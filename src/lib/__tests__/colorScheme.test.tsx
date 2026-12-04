import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readColorScheme, useColorScheme } from "../colorScheme";
import {
  STRIPE_ROLES,
  sheetAppearance,
  stripeRoleColours,
  useStripeAppearance,
  type StripeAppearance,
} from "../stripeAppearance";
import { installLightRoles } from "../testingColorRoles";

function Probe() {
  return <p>{useColorScheme()}</p>;
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("style");
});

describe("colorScheme (owner, 2026-12-04): the theme <html> is drawing", () => {
  it("reads <html data-theme>, Light when it says nothing", () => {
    expect(readColorScheme()).toBe("light");
    document.documentElement.setAttribute("data-theme", "dark");
    expect(readColorScheme()).toBe("dark");
    document.documentElement.setAttribute("data-theme", "light");
    expect(readColorScheme()).toBe("light");
  });

  it("follows the attribute when it changes", async () => {
    render(<Probe />);
    expect(screen.getByText("light")).toBeTruthy();
    await act(async () => document.documentElement.setAttribute("data-theme", "dark"));
    expect(screen.getByText("dark")).toBeTruthy();
  });
});

describe("stripeRoleColours: the roles Stripe's iframe cannot read, as the page draws them now", () => {
  beforeEach(() => {
    for (const [i, role] of Object.values(STRIPE_ROLES).entries()) {
      document.documentElement.style.setProperty(role, `#0000${String(i).padStart(2, "0")}`);
    }
  });

  it("reads every role from the live page, so Light and Dark need no copy of the palette", () => {
    const colours = stripeRoleColours();
    expect(colours.textPrimary).toBe("#000000");
    expect(Object.keys(colours).sort()).toEqual([...Object.keys(STRIPE_ROLES), "focusGlow"].sort());
  });

  it("draws the focus glow as border-focus at 18%", () => {
    document.documentElement.style.setProperty(STRIPE_ROLES.borderFocus, "#54d3da");
    expect(stripeRoleColours().focusGlow).toBe("rgb(84 211 218 / 0.18)");
  });

  it("fails loudly when a role is missing - a stylesheet not loaded is a bug, not a default", () => {
    document.documentElement.style.removeProperty(STRIPE_ROLES.textMuted);
    expect(() => stripeRoleColours()).toThrow(/--color-text-muted/);
  });
});

describe("installLightRoles (tests only): colors.css's Light, as a page would have it", () => {
  it("gives stripeRoleColours main's palette, and a Light device", () => {
    vi.unstubAllGlobals();
    installLightRoles();
    expect(stripeRoleColours()).toMatchObject({
      textPrimary: "#16202e",
      borderInput: "#d8dee4",
      actionPrimary: "#4fc7c7",
      surface: "#ffffff",
      focusGlow: "rgb(84 211 218 / 0.18)",
    });
    expect(readColorScheme()).toBe("light");
  });
});

describe("useStripeAppearance: Stripe's fields follow the theme, without remounting", () => {
  it("hands the sheet's look in Light, Stripe's night in Dark, and a new object only on a switch", async () => {
    installLightRoles();
    const seen: Array<StripeAppearance | undefined> = [];
    function Probe() {
      seen.push(useStripeAppearance(sheetAppearance));
      return null;
    }
    const { rerender, unmount } = render(<Probe />);
    const light = seen.at(-1);
    expect(light).toMatchObject({ theme: "stripe", variables: { colorText: "#16202e" } });
    rerender(<Probe />);
    expect(seen.at(-1)).toBe(light); // same identity: Stripe sees no changed prop
    await act(async () => document.documentElement.setAttribute("data-theme", "dark"));
    expect(seen.at(-1)).toMatchObject({ theme: "night" });
    unmount(); // before afterEach clears the roles it reads
  });
});
