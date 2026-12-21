"use client";

/**
 * The Minty cat at the bottom right of every app (owner, 2026-11-05): a pop-up on the cat lists
 * what it can do - always "Talk to Minty", plus whatever the page adds (minty-web's entity list
 * adds "Create company", which used to be its own floating +) - and "Talk to Minty" opens the
 * chat (`./ContactChat.tsx`), which ends by emailing the team through the app's `send`.
 *
 * Like `ProfilePanel`, the package never fetches: the app passes `send` (its own reach into
 * Flask's `POST /api/me/contact`) and its toast. The app id and the company come from the sidebar
 * host. Drawn only for someone signed in - the viewer is known - so the sign-in pages show no cat.
 *
 * The conversation lives here, not in the window, so closing and reopening the chat keeps it; a
 * sent message starts the next one fresh. Nothing is stored anywhere else.
 *
 * v0.15 (owner, 2026-11-09): the cat stood on a page's last controls (minty-payment-request-web's
 * pager), so it now leaves room for itself on a page that scrolls - an empty block its height at
 * the end, so whatever ends in the bottom-right corner can scroll up clear of it - and the pop-up's close
 * (x, "Tuck Minty away") leaves only a tab on the screen's edge, remembered in this browser
 * (`./tucked.ts`) until the tab is tapped. Escape still only closes the pop-up.
 *
 * v0.18 (owner, 2026-11-11): the cat starts tucked - a browser that has never brought it out sees
 * only the tab - and bringing it back opens its pop-up at once, the first line focused.
 *
 * v0.56 (owner, 2026-12-08): the cat no longer moves - dragging (v0.15) is gone, and a place an
 * older version remembered is ignored - and the cat and its tab both sit on `SPOT`, where
 * minty-web's entity list held its floating "+" (that list's "Create company" is now a button above
 * its search). The tab is a round button on that spot, no longer cut against the screen's edge.
 *
 * v0.73 (user, 2026-12-21): a page can have Minty say a tip (`useContactTip`) - a speech bubble
 * over the cat, or over its tab when tucked (the cat stays tucked), open on arrival and with no
 * close of its own. Pressing the cat or the tab works as before; the usual pop-up takes the
 * bubble's place while open, and the chat or FAQ hides it too. The room at the page's end grows by
 * the bubble's height, so a page's last controls can scroll clear of it.
 */

import {
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";

import { requireSidebarHost } from "../host";
import { draftScopeFromToken, useAutoSaveDraft } from "../lib/drafts";
import { DraftRestore } from "../ui/DraftRestore";
import { useViewer } from "../lib/viewer";
import { useLook, useSidebar } from "../sidebar/Sidebar";
import {
  useRegisteredContactActions,
  useRegisteredContactTip,
  type ContactAction,
} from "./actions";
import { CAT_ANIMATED, CAT_STILL, CAT_TAB_RIGHT } from "./assets";
import { ContactChat } from "./ContactChat";
import { AddGlyph, CalendarGlyph, ChatGlyph, CloseGlyph, FaqGlyph } from "./glyphs";
import { FaqPanel } from "./FaqPanel";
import { CONTACT_LOOK } from "./looks";
import type { Topic } from "./rules";
import { START, chatReducer, firstName } from "./script";
import { roomHost, usePageNeedsRoom } from "./pageRoom";
import { readTucked, readTuckedOnServer, setTucked, subscribeTucked } from "./tucked";

/**
 * What the app's `send` posts to minty-accounts-api's `POST /api/me/contact` - as a form
 * (`contactFormData`), since it can carry files (user, 2026-12-04).
 */
export type ContactMessage = {
  name: string;
  email: string;
  company: string;
  topic: Topic;
  message: string;
  /** Attached to the message: none, or up to `FILES_MAX` (`./rules`). */
  files: File[];
  app: string;
  entity?: string;
};

/**
 * The body every app's `send` posts: each answer as a field, each file as a `files` part, and the
 * company only when there is one. Post it as it is - no Content-Type, so the browser writes the
 * boundary.
 */
export function contactFormData(message: ContactMessage): FormData {
  const form = new FormData();
  const { files, entity, ...fields } = message;
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  if (entity) form.append("entity", entity);
  for (const file of files) form.append("files", file, file.name);
  return form;
}

/** Flask's answer: where the reply goes (the email given, as accepted). */
export type ContactReceipt = { reply_to?: string | null };

export type ContactLauncherProps = {
  /**
   * Posts the message; rejects with an `Error` - or any `{ message }`, the shape `ProfilePanel`'s
   * refusals take - whose `message` is the sentence to show.
   */
  send: (message: ContactMessage) => Promise<ContactReceipt>;
  /** The app's toast - the same callback `ProfilePanel` takes. */
  notify: (message: string, kind: "success" | "error") => void;
  /** Lines shown above "Talk to Minty" on every page; a page adds its own with `useContactActions`. */
  actions?: ContactAction[];
  /** Draw nothing (a public page, e.g. Petty Cash's shared report). */
  hidden?: boolean;
  /**
   * Where the email comes from when the viewer has none (minty-onboarding-web: its hand-off
   * carries none). Called once a page, and only when Contact Support is opened - a page whose
   * visitor never asks reads nothing. Decoration: a failure offers no email, and says so on the
   * console.
   */
  loadEmail?: () => Promise<string | null>;
};

/**
 * The public Microsoft Bookings page - minty-www's "Book a call" (its `siteConfig.bookingUrl`,
 * owner 2026-12-11); the cat's "Book a call" opens it in a new tab. Change the two together.
 */
export const BOOKING_URL =
  "https://bookings.cloud.microsoft/book/DailyMintyLimited@oliveandvinehk.com/";

const SEND_FAILED = "We couldn't send your message just now. Try again in a moment.";
const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2";

/**
 * Where the cat and its tab sit (owner, 2026-12-08): the spot minty-web's entity list held its
 * floating "+" - 1.5rem over the bottom (clear of a phone's home bar), 1.5rem from the right,
 * 2rem from `sm`, 2.5rem from `lg`; beside the 280px rail when the sidebar has one.
 */
const SPOT = "bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-6 sm:right-8 lg:right-10";
const SPOT_BESIDE_RAIL = "xl:right-[calc(280px+2.5rem)]";

/**
 * The room the cat (or its tab) takes at the bottom of the screen, as a block at the end of the
 * page: its height, the gap under it, and 8px more. The cat is 96px, 112px from `sm`; the tab 56px.
 */
const CAT_CLEARANCE =
  "h-[calc(6rem_+_max(1.5rem,env(safe-area-inset-bottom))_+_0.5rem)] sm:h-[calc(7rem_+_max(1.5rem,env(safe-area-inset-bottom))_+_0.5rem)]";
const TAB_CLEARANCE = "h-[calc(3.5rem_+_max(1.5rem,env(safe-area-inset-bottom))_+_0.5rem)]";

/**
 * Where a tip's bubble stands over the spot: 12px over the 56px tab, or where the pop-up opens over
 * the 96/112px cat - its tail under the tab's or the cat's middle.
 */
const TIP_OVER_TAB = "bottom-[68px]";
const TIP_TAIL_TAB = "right-[22px]";
const TIP_OVER_CAT = "bottom-[108px] sm:bottom-[124px]";
const TIP_TAIL_CAT = "right-[42px] sm:right-[50px]";

/** The refusal's own sentence, or ours when it has none. */
function sentenceOf(err: unknown): string {
  const message = (err as { message?: unknown } | null)?.message;
  return typeof message === "string" && message.trim() ? message : SEND_FAILED;
}

export function ContactLauncher({
  send,
  notify,
  actions = [],
  hidden = false,
  loadEmail,
}: ContactLauncherProps) {
  const viewer = useViewer();
  const pageActions = useRegisteredContactActions();
  const tip = useRegisteredContactTip();
  const look = CONTACT_LOOK[useLook()];
  const rail = useSidebar()?.rail ?? false;
  const [menuOpen, setMenuOpen] = useState(false);
  // What Minty's window shows: the chat, the FAQ (user, 2026-12-08), or nothing.
  const [panel, setPanel] = useState<"chat" | "faq" | null>(null);
  const chatOpen = panel === "chat";
  const tucked = useSyncExternalStore(subscribeTucked, readTucked, readTuckedOnServer);
  const [state, dispatch] = useReducer(chatReducer, START);
  // The message, kept in this browser 2 s after the last change (auto-save, 2026-11-20): per
  // person, not per company - one chat follows them through every company. Offered back when they
  // reach the message question again; gone once it is sent.
  const draftScope = useMemo(() => {
    try {
      const scope = draftScopeFromToken(requireSidebarHost().currentToken());
      return scope ? { userId: scope.userId, entityId: null } : null;
    } catch {
      return null;
    }
  }, []);
  const typedMessage = state.step === "message" ? state.draft : state.answers.message;
  const messageDraft = useAutoSaveDraft({
    scope: draftScope,
    form: "contact.message",
    record: "-",
    shape: 1,
    ready: state.step === "message",
    value: { message: typedMessage },
    dirty: typedMessage.trim() !== "" && state.step !== "sent",
  });
  // The still cat shows at once; the animated one (about half a megabyte) replaces it once the
  // browser has it, and every later page takes it from the cache.
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    const preload = new Image();
    preload.onload = () => setMoving(true);
    preload.src = CAT_ANIMATED;
    return () => {
      preload.onload = null;
    };
  }, []);
  const [loadedEmail, setLoadedEmail] = useState<string | null>(null);
  const emailAsked = useRef(false);
  const wantsEmail = Boolean(chatOpen && loadEmail && viewer && !viewer.email);

  // The email to offer, when the viewer has none: asked once a page, only once it is needed.
  useEffect(() => {
    if (!wantsEmail || emailAsked.current || !loadEmail) return;
    emailAsked.current = true;
    loadEmail()
      .then((email) => setLoadedEmail(email?.trim() || null))
      .catch((err: unknown) => {
        console.error("[contact] the email to suggest did not load", err);
      });
  }, [wantsEmail, loadEmail]);
  const cat = useRef<HTMLButtonElement>(null);
  const tab = useRef<HTMLButtonElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const needsRoom = usePageNeedsRoom(!hidden && Boolean(viewer), room);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const tipBubble = useRef<HTMLDivElement>(null);
  // The bubble's height, added to the page-end room while it shows.
  const [tipHeight, setTipHeight] = useState(0);
  const tipShown = tip !== null && !menuOpen && panel === null;
  useEffect(() => {
    const el = tipBubble.current;
    if (!tipShown || !el) {
      setTipHeight(0);
      return;
    }
    const measure = () => setTipHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const sizes = new ResizeObserver(measure);
    sizes.observe(el);
    return () => sizes.disconnect();
  }, [tipShown, tucked]);
  // Set by a tuck or a bring-back, so focus follows to what is drawn in place of what was pressed.
  const focusAfterTuck = useRef(false);

  useEffect(() => {
    if (!focusAfterTuck.current) return;
    focusAfterTuck.current = false;
    (tucked ? tab : cat).current?.focus();
  }, [tucked]);

  // The pop-up: focus its first line on open; a click anywhere else closes it.
  useEffect(() => {
    if (!menuOpen) return;
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!menu.current?.contains(target) && !cat.current?.contains(target)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menuOpen]);

  if (hidden || !viewer) return null;

  const closeMenu = () => {
    setMenuOpen(false);
    cat.current?.focus();
  };

  const closeChat = () => {
    setPanel(null);
    if (state.step === "sent") dispatch({ type: "reset" });
    cat.current?.focus();
  };

  const onSend = async () => {
    const { answers } = state;
    if (!answers.topic) return;
    dispatch({ type: "send" });
    const host = requireSidebarHost();
    const entity = host.entityId();
    try {
      const receipt = await send({
        name: answers.name,
        email: answers.email,
        company: answers.company,
        topic: answers.topic,
        message: answers.message,
        files: answers.files,
        app: host.app,
        ...(entity ? { entity } : {}),
      });
      dispatch({ type: "sent", replyTo: receipt?.reply_to ?? null });
      messageDraft.clear();
      notify("Message sent. We'll reply by email.", "success");
    } catch (err) {
      dispatch({ type: "failed", error: sentenceOf(err) });
      return;
    }
  };

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      closeMenu();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      items[(at + step + items.length) % items.length]?.focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      items[e.key === "Home" ? 0 : items.length - 1]?.focus();
    } else if (e.key === "Tab") {
      setMenuOpen(false);
    }
  };

  const lines: ContactAction[] = [
    ...actions,
    ...pageActions,
    {
      id: "talk",
      label: "Talk to Minty",
      icon: "chat",
      onSelect: () => setPanel("chat"),
    },
    // under Talk to Minty (user, 2026-12-11): minty-www's Bookings page, in a new tab
    { id: "book", label: "Book a call", icon: "calendar", href: BOOKING_URL, newTab: true },
    { id: "faq", label: "FAQ", icon: "faq", onSelect: () => setPanel("faq") },
  ];

  const spot = rail ? `${SPOT} ${SPOT_BESIDE_RAIL}` : SPOT;

  const tuck = (next: boolean) => {
    // brought back, the pop-up opens with it (owner, 2026-11-11) and takes the focus itself
    setMenuOpen(!next);
    setPanel(null);
    if (state.step === "sent") dispatch({ type: "reset" });
    focusAfterTuck.current = next;
    setTucked(next);
  };

  // Room at the end of a page that scrolls, for the cat or its tab (see CAT_CLEARANCE and
  // ./pageRoom.ts) - inside the app's scroll wrapper when it has one, or it would add nothing
  // that scrolls.
  const clearance = needsRoom
    ? createPortal(
        <div
          ref={room}
          aria-hidden="true"
          data-minty-cat-clearance=""
          className={`pointer-events-none w-full ${tucked ? TAB_CLEARANCE : CAT_CLEARANCE}`}
          // the tip's padding adds to the room's own height (and its offsetHeight): content-box,
          // set inline - an app's own unlayered `box-sizing: border-box` beats a utility class
          style={tipHeight ? { paddingTop: tipHeight + 12, boxSizing: "content-box" } : undefined}
        />,
        roomHost(),
      )
    : null;

  // The page's tip, said over the tab or the cat: an anchor of no size on the same spot, the
  // bubble standing on it. Not a control - nothing in it is pressed; the cat or tab is.
  const said = tipShown ? (
    <div className={`pointer-events-none fixed z-[150] ${spot}`}>
      <div
        ref={tipBubble}
        role="note"
        aria-label="Minty says"
        className={`pointer-events-auto absolute right-0 w-[min(18rem,calc(100vw-2rem))] origin-bottom-right animate-minty-rise rounded-2xl px-4 py-3 text-sm leading-relaxed motion-reduce:animate-none ${tucked ? TIP_OVER_TAB : TIP_OVER_CAT} ${look.popup} ${look.popupGreeting}`}
      >
        {tip}
        <span
          aria-hidden="true"
          className={`absolute size-3 -bottom-1.5 rotate-45 ${tucked ? TIP_TAIL_TAB : TIP_TAIL_CAT} ${look.popupTail}`}
        />
      </div>
    </div>
  ) : null;

  if (tucked) {
    return (
      <>
        {clearance}
        {said}
        <button
          ref={tab}
          type="button"
          aria-label="Bring Minty back"
          title="Bring Minty back"
          onClick={() => tuck(false)}
          className={`fixed z-[150] flex size-14 ${spot} cursor-pointer items-center justify-center overflow-hidden rounded-full ${FOCUS_RING} ${look.tab}`}
        >
          {/* The thinking cat (owner, 2026-11-11), drawn whole inside the round tab, mirrored so
              its "?" (kept upright) faces the page. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- a packaged component cannot use next/image's loader config */}
          <img
            src={CAT_TAB_RIGHT}
            alt=""
            width={40}
            height={40}
            draggable={false}
            className="size-10 shrink-0 select-none object-contain"
          />
        </button>
      </>
    );
  }

  return (
    <>
      {clearance}
      {said}
      <div className={`fixed z-[150] ${spot}`}>
        {menuOpen ? (
          <div
            ref={menu}
            id={menuId}
            role="menu"
            aria-label="Minty"
            onKeyDown={onMenuKey}
            className={`absolute w-[min(18rem,calc(100vw-2rem))] animate-minty-rise rounded-2xl p-2 motion-reduce:animate-none bottom-[108px] right-0 origin-bottom-right sm:bottom-[124px] ${look.popup}`}
          >
            <p className={`pb-1 pl-3 pr-11 pt-2 text-sm font-semibold ${look.popupGreeting}`}>
              Hi! How can I help?
            </p>
            {lines.map((line) => {
              const className = `flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium ${FOCUS_RING} ${look.popupItem}`;
              const body = (
                <>
                  <span className={look.popupIcon}>
                    {line.icon === "add" ? (
                      <AddGlyph />
                    ) : line.icon === "faq" ? (
                      <FaqGlyph />
                    ) : line.icon === "calendar" ? (
                      <CalendarGlyph />
                    ) : (
                      <ChatGlyph />
                    )}
                  </span>
                  {line.label}
                </>
              );
              return line.href !== undefined ? (
                <a
                  key={line.id}
                  href={line.href}
                  role="menuitem"
                  {...(line.newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  onClick={() => setMenuOpen(false)}
                  className={className}
                >
                  {body}
                </a>
              ) : (
                <button
                  key={line.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    line.onSelect();
                  }}
                  className={className}
                >
                  {body}
                </button>
              );
            })}
            {/* The pop-up's close tucks the cat away (owner, 2026-11-09). Last in the menu, so
                the first line still takes focus on open; drawn top right, beside the greeting. */}
            <button
              type="button"
              role="menuitem"
              aria-label="Tuck Minty away"
              title="Tuck Minty away"
              onClick={() => tuck(true)}
              className={`absolute right-1 top-1 flex size-11 cursor-pointer items-center justify-center rounded-xl ${FOCUS_RING} ${look.close}`}
            >
              <CloseGlyph />
            </button>
            <span
              aria-hidden="true"
              className={`absolute size-3 -bottom-1.5 right-[42px] rotate-45 sm:right-[50px] ${look.popupTail}`}
            />
          </div>
        ) : null}
        <button
          ref={cat}
          type="button"
          aria-label="Talk to Minty"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? menuId : undefined}
          onClick={() => {
            if (panel) {
              closeChat();
              return;
            }
            setMenuOpen((open) => !open);
          }}
          className={`group flex size-24 items-center justify-center rounded-full bg-transparent cursor-pointer transition-transform duration-150 active:scale-90 motion-reduce:transition-none motion-reduce:active:scale-100 sm:size-28 ${FOCUS_RING} ${look.cat}`}
        >
          {/* The owner's own waving cat (2026-11-05), no button behind it; the shadow follows
              its outline so it stays visible over a busy page. It squishes on a tap and hops
              once when a message is sent (this span). Under reduced motion, the still cat. */}
          <span
            key={state.step === "sent" ? "hop" : "rest"}
            className={`size-full ${state.step === "sent" ? "animate-minty-hop motion-reduce:animate-none" : ""}`}
          >
            <picture>
              <source srcSet={CAT_STILL} media="(prefers-reduced-motion: reduce)" />

              <img
                src={moving ? CAT_ANIMATED : CAT_STILL}
                alt=""
                width={112}
                height={112}
                draggable={false}
                className="size-full select-none object-contain drop-shadow-[0_4px_6px_rgba(17,19,19,0.28)]"
              />
            </picture>
          </span>
        </button>
      </div>
      {panel === "faq" ? (
        <FaqPanel
          app={requireSidebarHost().app}
          look={look}
          rail={rail}
          onClose={closeChat}
          onTalk={() => setPanel("chat")}
        />
      ) : null}
      {chatOpen ? (
        <ContactChat
          state={state}
          dispatch={dispatch}
          suggestions={{
            name: viewer.name || undefined,
            email: viewer.email || loadedEmail || undefined,
            company: requireSidebarHost().entityName() || undefined,
          }}
          name={firstName(viewer.name)}
          look={look}
          rail={rail}
          onClose={closeChat}
          onSend={onSend}
          draftNotice={
            messageDraft.offer && state.step === "message" ? (
              <DraftRestore
                stale={messageDraft.offer.stale}
                onRestore={() => {
                  const taken = messageDraft.restore();
                  if (taken) dispatch({ type: "type", draft: taken.value.message });
                }}
                onDiscard={messageDraft.discard}
              />
            ) : null
          }
        />
      ) : null}
    </>
  );
}
