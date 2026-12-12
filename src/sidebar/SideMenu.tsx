"use client";

/**
 * The side menu's contents - Figma 02 / 10-C (`43YI3MYtTfX5Xzz6dRoRuT`, frames 1410:2899,
 * 1867:3304, 1871:3057) - drawn in the sidebar's menu view (`./Sidebar.tsx`).
 *
 * ONE implementation since 2026-10-12 (it was minty-web's and a copy in
 * minty-payment-request-web). Everything that differs per app comes from the host (`../host.ts`):
 * where each item leads, which company and modules, what Logout owes, who is looking.
 *
 * Top to bottom: the Minty mark; THE PERSON (avatar + name), which switches the sidebar to My
 * Profile (the header's initials open it there directly); Select Company; Manage subscriptions
 * (only for a viewer whose `can_view_subscriptions` is true - admins, accountants and subscribers,
 * v0.19); then, INSIDE A COMPANY only (02-D), its Petty Cash and Payment Request sections - both
 * always (v0.67, the user 2026-12-12): a module the company has not activated keeps its heading,
 * its icon grey, and offers Activate (to Manage subscriptions) in place of its pages; the cat, above the last group (the user's rule); and
 * Settings (inside a company only - never on the entity list) and Logout.
 *
 * Every `src="/menu/..."` below is served from the CONSUMER's `public/` - Next cannot serve a
 * static file out of node_modules. `SIDEBAR_ASSETS` in `../host.ts` is that list, and each app
 * tests its `public/` against it.
 */

import Image from "next/image";
import type { ReactNode } from "react";

import { requireSidebarHost, type ModuleAccess, type SideMenuCurrent, type Viewer } from "../host";
import { setThemeChoice, useThemeChoice, type ThemeChoice } from "../lib/theme";
import { useViewer } from "../lib/viewer";
import { SIDEBAR_LOOK, type SidebarLookClasses } from "./looks";
import { useLook } from "./Sidebar";

export type MenuContext = {
  /**
   * Which modules the company has, when the page knows better than the token (the module
   * settings page reads them fresh). Omitted, the token's claims decide. A module that is off
   * keeps its section, greyed, with Activate in place of its pages.
   */
  modules?: ModuleAccess;
  /** The person looking, when the page already knows them; else read once per token. */
  viewer?: Viewer | null;
};

export type SideMenuProps = MenuContext & {
  /** Every link calls it as it navigates, and Logout before it leaves. */
  onClose: () => void;
  /**
   * The person's block. Given (inside the sidebar), it is a button that does this - switch to
   * My Profile, or just close on the profile page itself. Omitted (no slot to open it in), it is
   * the person as plain text: My Profile opens only in the sidebar (the owner, 2026-11-03).
   */
  onProfile?: () => void;
};

// The classes are the look's (`./looks.ts`). v2: rows are 44 high at least, grey until hovered,
// and the page being shown (aria-current) is tinted as the selected row. classic: the original
// Figma 02 rows (Inter 500 18px), grey, and the page being shown tinted pale teal with teal text
// (owner, 2026-11-18). Every row, Bills included, is tinted only on its own page.

function MenuLink({
  href,
  current,
  className,
  onNavigate,
  look: L,
  children,
}: {
  look: SidebarLookClasses;
  href: string;
  current: boolean;
  className: string;
  onNavigate: () => void;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      onClick={onNavigate}
      aria-current={current ? "page" : undefined}
      className={`${L.row} ${L.idle} ${className}`}
    >
      {children}
    </a>
  );
}

function Separator({ look: L }: { look: SidebarLookClasses }) {
  return <div className={L.separator} role="presentation" />;
}

/** Figma "Manage subscriptions": four outlined rings, placed as the design places them. */
function SubscriptionsIcon() {
  return (
    // The dots hide the ring where they sit: their SVGs are outlines only, and each draws its
    // fill in the sheet's own colour (white in Light, dark in Dark - not a white blob, 2026-12-04).
    <span className="relative block h-[31px] w-[28px] shrink-0" aria-hidden>
      <Image
        className="absolute left-[3px] top-[4px]"
        src="/menu/subscriptions-ring.svg"
        alt=""
        width={22}
        height={23}
        unoptimized
      />
      <Image
        className="absolute left-0 top-0 rounded-full bg-surface-card"
        src="/menu/subscriptions-dot-large.svg"
        alt=""
        width={16}
        height={16}
        unoptimized
      />
      <Image
        className="absolute left-[20px] top-[6px] rounded-full bg-surface-card"
        src="/menu/subscriptions-dot-small.svg"
        alt=""
        width={8}
        height={8}
        unoptimized
      />
      <Image
        className="absolute left-[6px] top-[21px] rounded-full bg-surface-card"
        src="/menu/subscriptions-dot-medium.svg"
        alt=""
        width={10}
        height={10}
        unoptimized
      />
    </span>
  );
}

function ModuleHeading({
  title,
  tone,
  icon,
  iconBox,
  active,
  look: L,
}: {
  look: SidebarLookClasses;
  title: ReactNode;
  tone: string;
  icon: { src: string; width: number; height: number };
  iconBox: string;
  /** False when the company has not activated the module: its disc and icon go grey. */
  active: boolean;
}) {
  return (
    <div className={L.moduleHeading}>
      <p className={`${L.moduleTitle} ${tone}`}>{title}</p>
      <span
        className={`flex size-[76px] shrink-0 items-center justify-center rounded-full ${active ? iconBox : L.inactiveIconBox}`}
        aria-hidden
      >
        <Image
          className={active ? undefined : L.inactiveIcon}
          src={icon.src}
          alt=""
          width={icon.width}
          height={icon.height}
          unoptimized
        />
      </span>
    </div>
  );
}

/**
 * A module the company has not activated (the user, 2026-12-12): one button, to Manage
 * subscriptions, where it is started. Offered only to a viewer who may open that page.
 */
function ActivateLink({
  look: L,
  href,
  module,
  onNavigate,
}: {
  look: SidebarLookClasses;
  href: string;
  module: string;
  onNavigate: () => void;
}) {
  return (
    <a href={href} onClick={onNavigate} className={L.activate} aria-label={`Activate ${module}`}>
      Activate
    </a>
  );
}

/** Material Symbols Rounded 400 (the icon rule), drawn inline: the classic look loads no icon font. */
const SUN_PATH =
  "M579-380.76q41-40.77 41-99Q620-538 579.24-579q-40.77-41-99-41Q422-620 381-579.24q-41 40.77-41 99Q340-422 380.76-381q40.77 41 99 41Q538-340 579-380.76ZM338.5-338.5Q280-397 280-480t58.5-141.5Q397-680 480-680t141.5 58.5Q680-563 680-480t-58.5 141.5Q563-280 480-280t-141.5-58.5ZM70-450q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32Q57.25-510 70-510h100q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H70Zm720 0q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h100q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H790ZM458.5-768.63Q450-777.25 450-790v-100q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v100q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63Zm0 720Q450-57.25 450-70v-100q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v100q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63ZM240-678l-57-56q-9-9-8.63-21.6.37-12.61 8.53-21.5 8.89-8.9 21.5-8.9 12.6 0 21.6 9l56 57q8 9 8 21t-8 20.5q-8 8.5-20.5 8.5t-21.5-8Zm494 495-56-57q-8-9-8-21.38 0-12.37 8.5-20.62 8.5-9 20.5-9t21 9l57 56q9 9 8.63 21.6-.37 12.61-8.53 21.5-8.89 8.9-21.5 8.9-12.6 0-21.6-9Zm-56-495q-9-9-9-21t9-21l56-57q9-9 21.6-8.63 12.61.37 21.5 8.53 8.9 8.89 8.9 21.5 0 12.6-9 21.6l-57 56q-8 8-20.36 8-12.37 0-21.64-8ZM182.9-182.9q-8.9-8.89-8.9-21.5 0-12.6 9-21.6l57-56q8.8-9 20.9-9 12.1 0 20.71 9 9.39 9 9.39 21t-9 21l-56 57q-9 9-21.6 8.63-12.61-.37-21.5-8.53Z";
const MOON_PATH =
  "M480-120q-150 0-255-105T120-480q0-135 79.5-229T408-830q20-5 34-1t22 15q8 10 7.5 25t-8.5 35q-9 23-14 47t-5 49q0 90 63 153t153 63q25 0 48.5-4.5T754-461q22-8 38-7t26 9q10 8 13 23t-2 36q-27 121-121 200.5T480-120Zm0-60q109 0 190-67.5T771-406q-25 11-53.5 16.5T660-384q-115 0-195.5-80.5T384-660q0-24 5-51.5t18-62.5q-98 27-162.5 109.5T180-480q0 125 87.5 212.5T480-180Z";

const AUTO_PATH =
  "M324-111.5Q251-143 197-197t-85.5-127Q80-397 80-480t31.5-156Q143-709 197-763t127-85.5Q397-880 480-880t156 31.5Q709-817 763-763t85.5 127Q880-563 880-480t-31.5 156Q817-251 763-197t-127 85.5Q563-80 480-80t-156-31.5ZM500-140q137-10 228.5-106T820-480q0-138-91.5-234T500-820v680Z";

/** Each mode: its name, its glyph, and the one a press moves to (Auto, Light, Dark, Auto ...). */
const THEME_MODE: Record<ThemeChoice, { name: string; path: string; next: ThemeChoice }> = {
  system: { name: "Auto", path: AUTO_PATH, next: "light" },
  light: { name: "Light", path: SUN_PATH, next: "dark" },
  dark: { name: "Dark", path: MOON_PATH, next: "system" },
};

/**
 * The theme button, top right of the sheet (2026-12-04): Auto (the device decides - the
 * default), Light or Dark. It shows the mode in force; each press moves to the next and saves it
 * for every app (`@minty/shared/theme`), drawn at once.
 */
function ThemeToggle({ look: L }: { look: SidebarLookClasses }) {
  const mode = THEME_MODE[useThemeChoice()];
  const label = `Theme: ${mode.name}. Switch to ${THEME_MODE[mode.next].name}`;
  return (
    <button
      type="button"
      onClick={() => setThemeChoice(mode.next)}
      className={L.themeToggle}
      data-skip-first-focus
      aria-label={label}
      title={label}
    >
      <svg width="24" height="24" viewBox="0 -960 960 960" fill="currentColor" aria-hidden>
        <path d={mode.path} />
      </svg>
    </button>
  );
}

/** Rendered only in the browser (inside the sidebar's portal), so the cookie and the URL exist. */
export function SideMenu({ modules, viewer, onClose, onProfile }: SideMenuProps) {
  const host = requireSidebarHost();
  const L = SIDEBAR_LOOK[useLook()];
  const person = useViewer(viewer);
  // Manage subscriptions is for every member, cashier and up, and subscribers (2026-12-09). A page's
  // own viewer may not carry the flag (the module page's comes from subscription-api), so the
  // profile read answers it then. Hidden until known, so nobody sees it come and go.
  const profile = useViewer();
  const canViewSubscriptions =
    (viewer?.can_view_subscriptions ?? profile?.can_view_subscriptions) === true;
  // Read off the URL, so every page gets it for free - and off `window.location`, not the app's
  // router hook: this is drawn inside the drawer's portal, in the browser only, and is re-rendered
  // each time the drawer opens, which is when the answer matters. (`host.usePathname()` is for the
  // provider, which must RE-RENDER on a move; here it would only add a subscription nothing uses,
  // and it would read null in a screen test that renders this menu with no router at all.)
  // What each route means is still the app's answer: host.currentOf.
  const current: SideMenuCurrent = host.currentOf(window.location.pathname);
  const entityId = host.entityId();
  // Inside a company only - and never on the entity list, where a person is choosing one.
  const inCompany = entityId !== "" && current !== "entities";
  // Read at every render, never memoised: the sidebar outlives a client-side move - the landing
  // stores a token after it has mounted - so a value kept from mount would describe no one.
  const access = modules ?? host.moduleAccess();

  // A page with unsaved changes asks first, and this is the one exit that needs saying so: it is
  // a button, so the leave guard's click rule never sees it, and logging out clears the token
  // BEFORE it navigates - a prompt answered with "stay" would leave the person on the page signed
  // out. The host owns both the asking and the leaving; `onClose` runs only once they have
  // committed, so "Go Back" leaves the menu as it was.
  const logout = () => host.logOut(onClose);
  const who = (
    <>
      <span className={L.avatar} aria-hidden>
        {person?.initials ?? ""}
      </span>
      <span className={L.name} aria-hidden>
        {person?.name ?? "My Profile"}
      </span>
    </>
  );
  const whoLabel = person ? `${person.name}, My Profile` : "My Profile";

  return (
    <nav className={L.nav} aria-label="Main navigation">
      <ThemeToggle look={L} />
      <Image
        className={L.logo}
        src="/menu/minty-logo.svg"
        alt="Minty"
        width={99}
        height={71}
        unoptimized
      />

      {onProfile ? (
        <button
          type="button"
          onClick={onProfile}
          aria-current={current === "profile" ? "page" : undefined}
          aria-label={whoLabel}
          className={L.person}
        >
          {who}
        </button>
      ) : (
        // No slot to open My Profile in, and no profile page to go to (the owner, 2026-11-03):
        // the person, as text.
        <div className={L.personStatic}>
          {who}
          {person ? <span className="sr-only">{person.name}</span> : null}
        </div>
      )}

      <div className={L.firstSeparator}>
        <Separator look={L} />
      </div>
      <div className={L.topLinks}>
        <MenuLink
          look={L}
          href={host.links.entities()}
          current={current === "entities"}
          onNavigate={onClose}
          className={L.selectEntity}
        >
          <span className="flex w-[28px] shrink-0 justify-center" aria-hidden>
            <Image src="/menu/select-entity.svg" alt="" width={22} height={20} unoptimized />
          </span>
          Select Entity
        </MenuLink>
        {canViewSubscriptions ? (
          <MenuLink
            look={L}
            href={host.links.subscriptions()}
            current={current === "subscriptions"}
            onNavigate={onClose}
            className={L.subscriptions}
          >
            <SubscriptionsIcon />
            <span className="max-w-[130px]">Manage subscriptions</span>
          </MenuLink>
        ) : null}
      </div>
      <div className={L.secondSeparator}>
        <Separator look={L} />
      </div>

      {inCompany ? (
        <div className="flex flex-col">
          <div className={L.pettyGroup} role="group" aria-label="Petty Cash">
            <ModuleHeading
              look={L}
              title="Petty Cash"
              tone={L.pettyTone}
              icon={{ src: "/menu/petty-cash.svg", width: 42, height: 45 }}
              iconBox={L.pettyIconBox}
              active={access.pettyCash}
            />
            {access.pettyCash ? (
              <>
                <MenuLink
                  look={L}
                  href={host.links.pettyCashDashboard()}
                  current={current === "dashboard"}
                  onNavigate={onClose}
                  className={L.dashboard}
                >
                  <Image
                    src="/menu/dashboard.svg"
                    alt=""
                    width={23}
                    height={23}
                    unoptimized
                    aria-hidden
                  />
                  Dashboard
                </MenuLink>
                <MenuLink
                  look={L}
                  href={host.links.pettyCashReports(entityId)}
                  current={current === "reports"}
                  onNavigate={onClose}
                  className={L.reports}
                >
                  <Image
                    src="/menu/reports.svg"
                    alt=""
                    width={23}
                    height={23}
                    unoptimized
                    aria-hidden
                  />
                  Reports
                </MenuLink>
              </>
            ) : canViewSubscriptions ? (
              <ActivateLink
                look={L}
                href={host.links.subscriptions()}
                module="Petty Cash"
                onNavigate={onClose}
              />
            ) : null}
          </div>
          <div className={L.moduleSeparator}>
            <Separator look={L} />
          </div>
          <div className={L.paymentGroup} role="group" aria-label="Payment Request">
            <ModuleHeading
              look={L}
              title={
                <>
                  Payment
                  <br aria-hidden /> Request
                </>
              }
              tone={L.paymentTone}
              icon={{ src: "/menu/payment-request.svg", width: 76, height: 76 }}
              iconBox={L.paymentIconBox}
              active={access.billing}
            />
            {access.billing ? (
              <MenuLink
                look={L}
                href={host.links.bills()}
                current={current === "bills"}
                onNavigate={onClose}
                className={L.bills}
              >
                <Image
                  src="/menu/bills.svg"
                  alt=""
                  width={27}
                  height={20}
                  unoptimized
                  aria-hidden
                />
                Bills
              </MenuLink>
            ) : canViewSubscriptions ? (
              <ActivateLink
                look={L}
                href={host.links.subscriptions()}
                module="Payment Request"
                onNavigate={onClose}
              />
            ) : null}
          </div>
        </div>
      ) : null}

      <div className={L.spacer} aria-hidden />
      {/* The cat sits above Settings and Logout on every page (the user's rule, 2026-09-29) -
          decoration, not navigation. Flask's own side panel draws the same one. */}
      <div className={L.cat}>
        <Image
          src="/menu/sidepanel_cat.webp"
          alt=""
          width={1370}
          height={1101}
          className="h-auto w-[min(100%,10rem)] select-none object-contain"
          draggable={false}
          unoptimized
        />
      </div>
      <Separator look={L} />
      <div className={L.bottomLinks}>
        {inCompany ? (
          <MenuLink
            look={L}
            href={host.links.settings()}
            current={current === "settings"}
            onNavigate={onClose}
            className={L.settings}
          >
            <span className="flex size-[31px] shrink-0 items-center justify-center" aria-hidden>
              <Image
                className="-scale-y-100"
                src="/menu/settings.svg"
                alt=""
                width={27}
                height={27}
                unoptimized
              />
            </span>
            Settings
          </MenuLink>
        ) : null}
        <button type="button" onClick={logout} className={`${L.row} ${L.idle} ${L.logout}`}>
          <span className="flex size-[31px] shrink-0 items-center justify-center" aria-hidden>
            <Image src="/menu/logout.svg" alt="" width={23} height={23} unoptimized />
          </span>
          Logout
        </button>
      </div>
    </nav>
  );
}
