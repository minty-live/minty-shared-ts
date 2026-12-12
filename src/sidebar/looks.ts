/**
 * The sidebar's two designs (the owner, 2026-10-20): ONE implementation, two sets of classes.
 *
 * - `v2` - the redesign, minty-web's "Minty v2" look (v0.4), on every `development` branch. Part 13
 *   semantic tokens from `@minty/shared/tokens.css`.
 * - `classic` - the original design, as minty-web's `main` draws it (and v0.1 of this package),
 *   on every `main` branch. Its geometry is kept verbatim, with Tailwind's own radius steps
 *   written in as pixels (`rounded-md` 6px, `-lg` 8px, `-xl` 12px) because `tokens.css`
 *   redefines those steps to Part 13's scale. Its colours are the Part 13 roles from
 *   `colors.css` (v0.23: one palette for every app, owner 2026-11-18), so the consumer loads
 *   `colors.css` or `tokens.css`.
 *
 * A consumer picks one: `<SidebarProvider look="classic">`; the default is `v2`, so a v0.5
 * consumer is unchanged.
 */

export type Look = "classic" | "v2";

export const SIDEBAR_LOOK = {
  v2: {
    /* Sidebar.tsx */
    scrim: "bg-overlay-scrim ease-(--ease-standard)",
    sheet: "border-l border-border-default sm:rounded-l-xl ease-(--ease-standard)",
    sheetProfile: "w-full bg-surface-sunk sm:w-[440px]",
    sheetMenu: "w-[min(100%,353px)] bg-surface-card",
    sheetOpen: "translate-x-0 shadow-overlay",
    /* NavMenu.tsx */
    menuButton:
      "inline-flex size-11 cursor-pointer items-center justify-center rounded-lg transition-colors duration-100 hover:bg-state-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
    /* ViewerBadge.tsx: a 44px hit area around a 28px circle */
    badge:
      "group -m-2 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-border-focus",
    badgeCircle:
      "inline-flex size-7 items-center justify-center rounded-full bg-accent-avatar-bg text-label font-semibold text-accent-avatar-ink transition-shadow duration-100 group-hover:ring-2 group-hover:ring-border-selected/25",
    /** The badge where no profile slot can open (v0.60): the same place, not a control. */
    badgeStatic: "-m-2 inline-flex size-11 shrink-0 items-center justify-center",
    /* SideMenu.tsx */
    row: "flex min-h-11 w-full items-center rounded-md text-title-l font-medium transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
    idle: "text-text-muted hover:bg-state-hover aria-[current=page]:bg-state-selected aria-[current=page]:text-text-link",
    button: "bg-state-selected text-text-link hover:bg-state-hover",
    separator: "h-px w-full shrink-0 bg-border-subtle",
    moduleHeading: "flex items-center justify-between pl-5",
    moduleTitle: "text-title-l font-semibold",
    person:
      "mt-8 flex min-h-11 w-full cursor-pointer items-center gap-10 rounded-md py-1 pl-9 text-left transition-colors duration-100 hover:bg-state-hover aria-[current=page]:bg-state-selected focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
    /** The person, where no profile slot can open (v0.12): the same block, not a control. */
    personStatic: "mt-8 flex min-h-11 w-full items-center gap-10 rounded-md py-1 pl-9 text-left",
    avatar:
      "flex h-[57px] w-[56px] shrink-0 items-center justify-center rounded-full bg-accent-avatar-bg text-display-l font-medium text-accent-avatar-ink",
    name: "max-w-[130px] break-words text-title-l text-text-primary",
    nav: "relative flex min-h-full flex-col px-12 pt-[max(48px,env(safe-area-inset-top,0px))] pb-[max(40px,env(safe-area-inset-bottom,0px))]",
    /** The Light / Dark toggle (2026-12-04): a 44px icon button in the sheet's top right. */
    themeToggle:
      "absolute right-3 top-[max(12px,env(safe-area-inset-top,0px))] inline-flex size-11 cursor-pointer items-center justify-center rounded-lg text-text-muted transition-colors duration-100 hover:bg-state-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
    logo: "ml-22 h-auto w-[99px] shrink-0",
    firstSeparator: "mt-8",
    topLinks: "mt-4 flex flex-col gap-1",
    selectEntity: "gap-5 pl-8",
    subscriptions: "gap-5 py-2 pl-8",
    secondSeparator: "mt-4",
    pettyGroup: "mt-6 flex flex-col",
    pettyTone: "text-module-pettycash-ink",
    pettyIconBox: "bg-module-pettycash-wash",
    /** Payment Request's disc: the page draws it (not its SVG), so it deepens in Dark like Petty Cash's. */
    paymentIconBox: "bg-module-payment-wash",
    dashboard: "mt-4 gap-6 pl-5",
    reports: "gap-6 pl-5",
    moduleSeparator: "mt-6",
    paymentGroup: "mt-6 flex flex-col",
    paymentTone: "text-module-payment-ink",
    bills: "mt-7 gap-6 pl-4",
    /** A module the company has not activated (2026-12-12): a grey disc, a grey icon, Activate. */
    inactiveIconBox: "bg-surface-sunk",
    inactiveIcon: "grayscale opacity-60",
    activate:
      "mt-4 flex min-h-11 w-full items-center justify-center rounded-md bg-action-primary text-label font-semibold text-action-on-primary transition-colors duration-100 hover:bg-action-primary-hover active:bg-action-primary-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
    spacer: "min-h-6 flex-1",
    cat: "flex shrink-0 justify-center pb-4",
    bottomLinks: "mt-4 flex flex-col gap-1",
    settings: "gap-4 pl-4",
    logout: "cursor-pointer gap-4 pl-4 text-left",
  },
  classic: {
    scrim: "bg-overlay-scrim ease-out",
    // The shadow only while open, as in v2 (695ae34): closed, the sheet waits past the right edge
    // and its shadow fell back onto every page as a faint strip - a fix, not a look.
    sheet: "border border-border-subtle ease-out",
    sheetProfile: "w-full bg-surface-sunk sm:w-[440px]",
    sheetMenu: "w-[min(100%,353px)] bg-surface-card",
    sheetOpen: "translate-x-0 shadow-[-6px_4px_18px_0px_rgba(15,23,42,0.1)]",
    menuButton:
      "inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[6px] transition-colors hover:bg-state-hover",
    badge:
      "inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent-avatar-bg text-[12px] font-semibold text-accent-avatar-ink transition-shadow hover:ring-2 hover:ring-border-selected/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
    badgeCircle: undefined,
    /** The badge where no profile slot can open (v0.60): the same circle, not a control. */
    badgeStatic:
      "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-avatar-bg text-[12px] font-semibold text-accent-avatar-ink",
    row: "flex w-full items-center rounded-[12px] text-[18px] font-medium leading-[22px] transition-colors",
    idle: "text-text-muted hover:bg-state-hover aria-[current=page]:bg-state-selected aria-[current=page]:text-state-selected-ink",
    button: "bg-state-selected text-text-link hover:bg-state-hover",
    separator: "h-px w-full shrink-0 bg-border-subtle",
    moduleHeading: "flex items-center justify-between pl-[19px]",
    moduleTitle: "text-[18px] font-bold leading-[22px]",
    person:
      "mt-[30px] flex w-full cursor-pointer items-center gap-[40px] rounded-[12px] py-[3px] pl-[35px] text-left hover:bg-state-hover",
    /** The person, where no profile slot can open (v0.12): the same block, not a control. */
    personStatic:
      "mt-[30px] flex w-full items-center gap-[40px] rounded-[12px] py-[3px] pl-[35px] text-left",
    avatar:
      "flex h-[57px] w-[56px] shrink-0 items-center justify-center rounded-[91px] bg-accent-avatar-bg text-[30px] font-medium text-accent-avatar-ink",
    name: "max-w-[130px] break-words text-[18px] leading-[22px] text-text-primary",
    nav: "relative flex min-h-full flex-col pl-[49px] pr-[53px] pt-[max(49px,env(safe-area-inset-top,0px))] pb-[max(42px,env(safe-area-inset-bottom,0px))]",
    /** The Light / Dark toggle (2026-12-04): a 44px icon button in the sheet's top right. */
    themeToggle:
      "absolute right-[12px] top-[max(12px,env(safe-area-inset-top,0px))] inline-flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[12px] text-text-muted transition-colors hover:bg-state-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
    logo: "ml-[89px] h-auto w-[99px] shrink-0",
    firstSeparator: "mt-[32px]",
    topLinks: "mt-[15px] flex flex-col gap-[3px]",
    selectEntity: "min-h-[52px] gap-[21px] pl-[32px]",
    subscriptions: "min-h-[66px] gap-[21px] pl-[32px]",
    secondSeparator: "mt-[16px]",
    pettyGroup: "mt-[25px] flex flex-col",
    pettyTone: "text-module-pettycash-ink",
    pettyIconBox: "bg-module-pettycash-wash",
    /** Payment Request's disc: the page draws it (not its SVG), so it deepens in Dark like Petty Cash's. */
    paymentIconBox: "bg-module-payment-wash",
    dashboard: "mt-[14px] min-h-[44px] gap-[24px] pl-[19px]",
    reports: "min-h-[44px] gap-[24px] pl-[19px]",
    moduleSeparator: "mt-[26px]",
    paymentGroup: "mt-[30px] flex flex-col",
    paymentTone: "text-module-payment-ink",
    bills: "mt-[28px] min-h-[41px] gap-[25px] pl-[17px]",
    /** A module the company has not activated (2026-12-12): a grey disc, a grey icon, Activate. */
    inactiveIconBox: "bg-surface-sunk",
    inactiveIcon: "grayscale opacity-60",
    activate:
      "mt-[14px] flex min-h-[44px] w-full items-center justify-center rounded-[12px] bg-action-primary text-[14px] font-semibold leading-[20px] text-action-on-primary transition-colors hover:bg-action-primary-hover active:bg-action-primary-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
    spacer: "min-h-[24px] flex-1",
    cat: "flex shrink-0 justify-center pb-[16px]",
    bottomLinks: "mt-[14px] flex flex-col gap-[3px]",
    settings: "min-h-[52px] gap-[16px] pl-[14px]",
    logout: "min-h-[44px] cursor-pointer gap-[16px] pl-[14px] text-left",
  },
} as const satisfies Record<Look, Record<string, string | undefined>>;

export type SidebarLookClasses = (typeof SIDEBAR_LOOK)[Look];
