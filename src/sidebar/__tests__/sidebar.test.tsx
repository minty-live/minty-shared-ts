// What the PACKAGE owns: the drawer's mechanics, and that every per-app answer is taken from the
// host and nowhere else. Each app's own wiring - which header mounts the openers, which routes
// exist, what its cookie holds - stays tested in that app (minty-web's and
// minty-payment-request-web's `components/ui/__tests__/Sidebar.test.tsx`, which diverged on
// purpose).

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { installFakeHost, type FakeHost } from "../../../test/fakeHost";
import {
  _resetSidebarHostForTests,
  requireSidebarHost,
  setSidebarHost,
  type Viewer,
} from "../../host";
import { _setViewerLoaderForTests } from "../../lib/viewer";
import { NavMenu } from "../NavMenu";
import { ViewerBadge } from "../ViewerBadge";
import { SidebarProvider } from "../Sidebar";
import { SIDEBAR_LOOK } from "../looks";

// The fake host's usePathname reads window.location, as a real app's router would reflect it.
// No `vi.mock("next/navigation")` anywhere here: the package does not import it (see host.ts).
function at(path: string) {
  window.history.replaceState({}, "", path);
}

const ADMIN: Viewer = { name: "Olive Owner", initials: "OO", can_view_subscriptions: true };

function app(viewer?: Viewer | null) {
  return (
    <SidebarProvider profile={<p>the profile slot</p>}>
      <NavMenu viewer={viewer} />
    </SidebarProvider>
  );
}

const menu = () => screen.queryByRole("navigation", { name: "Main navigation" });
const open = () => userEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
const item = (name: string) => screen.getByRole("link", { name });

let host: FakeHost;

describe("the packaged sidebar", () => {
  beforeEach(() => {
    host = installFakeHost();
    _setViewerLoaderForTests(null);
    at("/entities");
  });

  it("will not render without a host, and says which file is missing", () => {
    _resetSidebarHostForTests();
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    // Two matches rather than one with the `s` flag: the target is ES2017, as in every app.
    expect(() => render(app())).toThrow(/no sidebar host/);
    expect(() => render(app())).toThrow(/sidebarHost/);
    quiet.mockRestore();
  });

  it("refuses another APP's host rather than letting one quietly win", () => {
    expect(() => setSidebarHost({ ...host, app: "some-other-app" })).toThrow(/one page, one app/);
  });

  it("lets the same app re-register, because that is what a dev reload does", () => {
    // Next evaluates a host module once per bundler layer and again on every HMR edit, each time
    // building a fresh object literal. Keying this guard on identity threw on an ordinary reload.
    expect(() => setSidebarHost({ ...host, entityId: () => "after-hmr" })).not.toThrow();
    expect(requireSidebarHost().entityId()).toBe("after-hmr");
  });

  it("takes every destination from the host", async () => {
    host.setEntity("e1", "Acme");
    host.setCurrent("settings");
    at("/entity/abcd1234/acme/settings/modules");
    render(app(ADMIN));
    await open();

    expect(item("Select Entity")).toHaveAttribute("href", "/entities");
    expect(item("Manage subscriptions")).toHaveAttribute("href", "/subscription");
    expect(item("Dashboard")).toHaveAttribute("href", "https://minty.test/entity/e1/enter");
    expect(item("Reports")).toHaveAttribute(
      "href",
      "https://minty.test/entity/e1/petty-cash/reports",
    );
    expect(item("Bills")).toHaveAttribute("href", "https://bills.test/");
    expect(item("Settings")).toHaveAttribute("href", "/entity/abcd1234/acme/settings/modules");
  });

  it("marks the page being shown as current (Part 14 Nav item, Active)", async () => {
    host.setCurrent("entities");
    render(app(ADMIN));
    await open();
    expect(item("Select Entity")).toHaveAttribute("aria-current", "page");
    expect(item("Manage subscriptions")).not.toHaveAttribute("aria-current");
  });

  // Owner, 2026-11-18: Bills is an ordinary row (no longer tinted on every page), and the module
  // rows highlight on their own page like the others.
  it.each(["dashboard", "reports", "bills"] as const)(
    "marks the %s row current on its own page, and only there",
    async (where) => {
      host.setEntity("e1", "Acme");
      host.setCurrent(where);
      render(app(ADMIN));
      await open();
      const rows = { dashboard: "Dashboard", reports: "Reports", bills: "Bills" };
      for (const [key, name] of Object.entries(rows)) {
        if (key === where) expect(item(name)).toHaveAttribute("aria-current", "page");
        else expect(item(name)).not.toHaveAttribute("aria-current");
      }
    },
  );

  // Manage subscriptions is always there, like Select Entity (the user, 2026-12-14): the page
  // itself shows each person only the rows they may see. `can_view_subscriptions` gates Activate.
  it.each<[string, Viewer | null]>([
    ["true", ADMIN],
    ["false", { name: "Cass Cashier", initials: "CC", can_view_subscriptions: false }],
    ["missing", { name: "Cass Cashier", initials: "CC" }],
    ["unknown (no viewer yet)", null],
  ])("shows Manage subscriptions when the flag is %s", async (_label, viewer) => {
    render(app(viewer));
    await open();
    expect(item("Select Entity")).toBeInTheDocument();
    expect(item("Manage subscriptions")).toHaveAttribute("href", "/subscription");
  });

  it("reads the flag from the profile when the page's own viewer does not carry it", async () => {
    // the module page hands in subscription-api's viewer, which knows nothing of the flag:
    // Activate (the flag's one remaining use) still appears once the profile says yes
    host.setEntity("e1", "Acme");
    host.setCurrent(null);
    host.setModules({ pettyCash: true, billing: false });
    at("/entity/abcd1234/acme");
    host.setToken("t1");
    _setViewerLoaderForTests(() => Promise.resolve(ADMIN));
    render(app({ name: "Olive Owner", initials: "OO" }));
    await open();
    const paymentGroup = screen.getByRole("group", { name: "Payment Request" });
    expect(await within(paymentGroup).findByRole("link", { name: /Activate/ })).toHaveAttribute(
      "href",
      "/subscription",
    );
  });

  it("casts its shadow only while open, so the closed sheet leaves no strip on the page's edge", async () => {
    render(app());
    const opener = screen.getByRole("button", { name: "Open navigation menu" });
    const panel = document.getElementById(opener.getAttribute("aria-controls") ?? "");
    expect(panel).not.toBeNull();
    // Closed, the sheet sits just past the right edge; a shadow there bled ~20px back onto
    // every page.
    expect(panel).not.toHaveClass("shadow-overlay");
    await open();
    expect(panel).toHaveClass("shadow-overlay");
  });

  it("draws no rail unless the app asks for one", () => {
    render(app());
    expect(screen.queryByRole("complementary", { name: "Sidebar" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Open navigation menu" }).parentElement,
    ).not.toHaveClass("xl:hidden");
  });

  it("with `rail`, keeps the menu on screen from 1280px and hides the ≡ there", async () => {
    host.setEntity("e1", "Acme");
    at("/entity/abcd1234/acme/settings/modules");
    render(
      <SidebarProvider rail profile={<p>the profile slot</p>}>
        <NavMenu />
      </SidebarProvider>,
    );
    const rail = await screen.findByRole("complementary", { name: "Sidebar" });
    expect(rail).toHaveClass("hidden", "xl:block", "w-[280px]");
    expect(within(rail).getByRole("navigation", { name: "Main navigation" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open navigation menu" }).parentElement).toHaveClass(
      "xl:hidden",
    );

    // The rail's person block opens My Profile in the sheet.
    await userEvent.click(within(rail).getByRole("button", { name: /My Profile/ }));
    expect(await screen.findByText("the profile slot")).toBeInTheDocument();
  });

  // Every module is always shown inside a company (the user, 2026-12-12): one the company has not
  // activated keeps its heading, its icon goes grey, and instead of its pages it offers Activate,
  // which leads to Manage subscriptions.
  it("draws every module inside a company; one not activated is grey with Activate", async () => {
    host.setEntity("e1", "Acme");
    host.setCurrent(null);
    host.setModules({ pettyCash: true, billing: false });
    at("/entity/abcd1234/acme");
    render(app(ADMIN));
    await open();

    const pettyGroup = screen.getByRole("group", { name: "Petty Cash" });
    expect(within(pettyGroup).getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    expect(within(pettyGroup).queryByRole("link", { name: /Activate/ })).toBeNull();
    // its heading in the module's amber, as Payment Request's is in its blue (the user, 2026-11-23)
    expect(within(pettyGroup).getByText("Petty Cash")).toHaveClass("text-module-pettycash-ink");

    const paymentGroup = screen.getByRole("group", { name: "Payment Request" });
    expect(within(paymentGroup).queryByRole("link", { name: "Bills" })).toBeNull();
    expect(
      within(paymentGroup).getByRole("link", { name: "Activate Payment Request" }),
    ).toHaveAttribute("href", "/subscription");
    expect(paymentGroup.querySelector("img")).toHaveClass("grayscale");
    expect(pettyGroup.querySelector("img")).not.toHaveClass("grayscale");
    expect(screen.getByRole("link", { name: "Settings" })).toBeInTheDocument();
  });

  it("offers Activate for Petty Cash too, and closes the menu on the way", async () => {
    host.setEntity("e1", "Acme");
    host.setCurrent(null);
    host.setModules({ pettyCash: false, billing: true });
    at("/entity/abcd1234/acme");
    render(app(ADMIN));
    await open();

    const pettyGroup = screen.getByRole("group", { name: "Petty Cash" });
    expect(within(pettyGroup).queryByRole("link", { name: "Dashboard" })).toBeNull();
    expect(within(pettyGroup).queryByRole("link", { name: "Reports" })).toBeNull();
    const activate = within(pettyGroup).getByRole("link", { name: "Activate Petty Cash" });
    expect(activate).toHaveTextContent("Activate");
    expect(
      within(screen.getByRole("group", { name: "Payment Request" })).getByRole("link", {
        name: "Bills",
      }),
    ).toBeInTheDocument();

    activate.addEventListener("click", (e) => e.preventDefault());
    await userEvent.click(activate);
    await waitFor(() => expect(menu()).not.toBeInTheDocument());
  });

  it("shows a module not activated without Activate to someone who cannot manage subscriptions", async () => {
    host.setEntity("e1", "Acme");
    host.setCurrent(null);
    host.setModules({ pettyCash: true, billing: false });
    at("/entity/abcd1234/acme");
    render(app({ name: "Cass Cashier", initials: "CC", can_view_subscriptions: false }));
    await open();

    const paymentGroup = screen.getByRole("group", { name: "Payment Request" });
    expect(paymentGroup.querySelector("img")).toHaveClass("grayscale");
    expect(within(paymentGroup).queryByRole("link")).toBeNull();
  });

  it("sets the Petty Cash heading in the module's amber in both looks (the user, 2026-11-23)", () => {
    expect(SIDEBAR_LOOK.classic.pettyTone).toBe("text-module-pettycash-ink");
    expect(SIDEBAR_LOOK.v2.pettyTone).toBe("text-module-pettycash-ink");
  });

  it("draws no module sections and no Settings on the entity list", async () => {
    host.setEntity("e1", "Acme");
    host.setCurrent("entities");
    render(app());
    await open();

    expect(screen.queryByRole("group", { name: "Petty Cash" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Payment Request" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();
  });

  it("hands Logout to the host and closes only once it says the person is going", async () => {
    const logOut = vi.fn();
    host = installFakeHost({ logOut });
    render(app());
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Logout" }));

    expect(logOut).toHaveBeenCalledTimes(1);
    // The drawer is still open: the host has not called back, which is what "Go Back" on an
    // unsaved form looks like. A menu that closed first would leave them on the page, menu gone.
    expect(menu()).toBeInTheDocument();

    const onLeaving = logOut.mock.calls[0][0] as () => void;
    onLeaving();
    await waitFor(() => expect(menu()).not.toBeInTheDocument());
  });

  it("holds the page still through the host, and lets go on closing", async () => {
    render(app());
    await open();
    expect(host.released()).toBe(0);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(host.released()).toBe(1));
  });

  it("switches to My Profile from the menu", async () => {
    host.setCurrent(null);
    render(app());
    await open();
    await userEvent.click(screen.getByRole("button", { name: "My Profile" }));

    expect(screen.getByText("the profile slot")).toBeInTheDocument();
    expect(menu()).not.toBeInTheDocument();
  });

  it("just closes on the profile page itself, instead of opening it over itself", async () => {
    host.setCurrent("profile");
    at("/profile");
    render(app());
    await open();
    await userEvent.click(screen.getByRole("button", { name: "My Profile" }));

    await waitFor(() => expect(menu()).not.toBeInTheDocument());
    expect(screen.queryByText("the profile slot")).not.toBeInTheDocument();
  });
});

// No app has a profile PAGE any more (the owner, 2026-11-03: My Profile opens only in the
// sidebar). Without a slot to open it in, nothing pretends to open it.
describe("with no profile slot", () => {
  const ANN = { name: "Ann Lee", initials: "AL" };

  beforeEach(() => {
    host = installFakeHost();
    _setViewerLoaderForTests(null);
    at("/entities");
  });

  it("draws the menu's person as plain text - no link, no button", async () => {
    render(
      <SidebarProvider>
        <NavMenu viewer={ANN} />
      </SidebarProvider>,
    );
    await open();
    const nav = menu()!;
    // shown, and read out once (the drawn name is aria-hidden, as on the button)
    expect(
      within(nav).getByText("Ann Lee", { ignore: '[aria-hidden="true"], [aria-hidden="true"] *' }),
    ).toHaveClass("sr-only");
    expect(within(nav).queryByRole("link", { name: /My Profile/ })).toBeNull();
    expect(within(nav).queryByRole("button", { name: /My Profile/ })).toBeNull();
  });

  it("the same in the ≡'s own drawer, outside any provider", async () => {
    render(<NavMenu viewer={ANN} />);
    await open();
    expect(within(menu()!).queryByRole("link", { name: /My Profile/ })).toBeNull();
  });

  // The user, 2026-12-09 (My Profile switched off in every app): the initials are the person,
  // shown - not a control, and no longer a link to the entity list.
  it("draws the header's initials as the person, not a link or a button", () => {
    render(<ViewerBadge viewer={ANN} />);
    const badge = screen.getByRole("img", { name: "Ann Lee" });
    expect(badge).toHaveTextContent("AL");
    expect(badge).toHaveAttribute("title", "Ann Lee");
    expect(badge).not.toHaveClass("cursor-pointer");
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("Manage subscriptions' icon in Dark (2026-12-04)", () => {
  beforeEach(() => {
    host = installFakeHost();
    _setViewerLoaderForTests(null);
    at("/entities");
  });

  it("fills its three dots with the sheet's own colour, not white, so they are not blobs on a dark sheet", async () => {
    render(app(ADMIN));
    await open();
    const link = screen.getByRole("link", { name: /Manage subscriptions/ });
    const dots = [...link.querySelectorAll("img")].filter((img) =>
      img.getAttribute("src")?.includes("subscriptions-dot-"),
    );
    expect(dots).toHaveLength(3);
    for (const dot of dots) expect(dot).toHaveClass("rounded-full", "bg-surface-card");
  });
});

describe("the Auto / Light / Dark button, top right of the sidebar (2026-12-04)", () => {
  let deviceDark = false;
  beforeEach(() => {
    host = installFakeHost();
    _setViewerLoaderForTests(null);
    at("/entities");
    document.cookie = "minty_theme=; path=/; max-age=0";
    deviceDark = false;
    vi.stubGlobal("matchMedia", () => ({
      get matches() {
        return deviceDark;
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });

  const button = (now: string, next: string) =>
    screen.findByRole("button", { name: `Theme: ${now}. Switch to ${next}` });

  it("starts on Auto - the device decides - until it is pressed", async () => {
    render(app());
    await open();
    expect(await button("Auto", "Light")).toBeInTheDocument();
    // a corner shortcut: opening the menu still puts the keyboard on its first item
    expect(await button("Auto", "Light")).not.toHaveFocus();
  });

  it("cycles Auto, Light, Dark, Auto: each saved for every app, drawn at once, menu kept open", async () => {
    deviceDark = true;
    document.documentElement.setAttribute("data-theme", "dark");
    render(app());
    await open();
    await userEvent.click(await button("Auto", "Light"));
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(document.cookie).toContain("minty_theme=light");
    expect(menu()).toBeInTheDocument();
    await userEvent.click(await button("Light", "Dark"));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(document.cookie).toContain("minty_theme=dark");
    await userEvent.click(await button("Dark", "Auto"));
    expect(document.cookie).toContain("minty_theme=system");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark"); // the device is dark
    expect(await button("Auto", "Light")).toBeInTheDocument();
  });

  it.each(["classic", "v2"] as const)(
    "%s draws the toggle in colors.css's roles, a 44px target",
    (look) => {
      const slot = SIDEBAR_LOOK[look].themeToggle;
      expect(slot).toMatch(/(?:^|\s)(?:size-11|h-\[44px\] w-\[44px\])(?=\s|$)/);
      expect(slot).not.toMatch(
        /#[0-9a-f]{3,8}\b|\b(?:bg|text|border)-(?:white|black|gray|slate)\b/i,
      );
    },
  );
});
