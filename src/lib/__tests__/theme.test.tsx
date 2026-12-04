import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  THEME_COOKIE,
  THEME_SCRIPT,
  readThemeChoice,
  setThemeChoice,
  themeCookieDomain,
} from "../theme";

type Listener = () => void;

/** A device whose dark setting the test flips. */
function fakeDevice(dark: boolean) {
  const listeners = new Set<Listener>();
  vi.stubGlobal("matchMedia", (q: string) => {
    if (q !== "(prefers-color-scheme: dark)") throw new Error(`unexpected query ${q}`);
    return {
      get matches() {
        return dark;
      },
      addEventListener: (_: string, l: Listener) => listeners.add(l),
      removeEventListener: (_: string, l: Listener) => listeners.delete(l),
    };
  });
  return {
    flip(next: boolean) {
      dark = next;
      for (const l of listeners) l();
    },
  };
}

const runScript = () => new Function(THEME_SCRIPT)();
const theme = () => document.documentElement.getAttribute("data-theme");

beforeEach(() => {
  document.cookie = `${THEME_COOKIE}=; path=/; max-age=0`;
  document.documentElement.removeAttribute("data-theme");
});
afterEach(() => vi.unstubAllGlobals());

describe("the saved override (the sidebar's Light / Dark toggle, 2026-12-04)", () => {
  it("is System until the person chooses, and ignores anything that is not one of the three", () => {
    expect(readThemeChoice()).toBe("system");
    document.cookie = `${THEME_COOKIE}=purple; path=/`;
    expect(readThemeChoice()).toBe("system");
    document.cookie = `${THEME_COOKIE}=dark; path=/`;
    expect(readThemeChoice()).toBe("dark");
  });

  it("is shared by every app on dailyminty.com, and host-only elsewhere", () => {
    expect(themeCookieDomain("my.dailyminty.com")).toBe(".dailyminty.com");
    expect(themeCookieDomain("dev-pettycash.dailyminty.com")).toBe(".dailyminty.com");
    expect(themeCookieDomain("localhost")).toBeNull();
    expect(themeCookieDomain("minty-web-git-x.vercel.app")).toBeNull();
    expect(themeCookieDomain("evil-dailyminty.com")).toBeNull();
  });

  it("is saved and drawn at once; System hands the look back to the device", () => {
    fakeDevice(false);
    setThemeChoice("dark");
    expect(readThemeChoice()).toBe("dark");
    expect(theme()).toBe("dark");
    setThemeChoice("system");
    expect(theme()).toBe("light"); // the device is light
  });
});

describe("THEME_SCRIPT: the choice is drawn before the first paint", () => {
  it("System follows the device, now and when it switches", () => {
    const device = fakeDevice(true);
    runScript();
    expect(theme()).toBe("dark");
    device.flip(false);
    expect(theme()).toBe("light");
  });

  it("a chosen Light or Dark wins over the device, and stays when the device switches", () => {
    const device = fakeDevice(true);
    document.cookie = `${THEME_COOKIE}=light; path=/`;
    runScript();
    expect(theme()).toBe("light");
    device.flip(false);
    document.cookie = `${THEME_COOKIE}=dark; path=/`;
    device.flip(true);
    expect(theme()).toBe("dark");
    device.flip(false);
    expect(theme()).toBe("dark");
  });
});
