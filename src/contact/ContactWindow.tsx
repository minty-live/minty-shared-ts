"use client";

/**
 * Minty's window: the frame the chat (`./ContactChat`) and the FAQ (`./FaqPanel`, user 2026-12-08)
 * both draw in, so they dock and look the same - a full-screen sheet on a phone; from `sm` a 380px
 * panel above the cat, left of the 280px rail when the sidebar has one. Its header is Minty's
 * avatar, "Talk to Minty" with what the window is showing under it, and Close. Escape closes.
 *
 * Non-modal, like any chat: the page stays usable beside it on a computer.
 */

import { useId, type ReactNode } from "react";

import { CloseGlyph, MintyAvatar } from "./glyphs";
import type { ContactLookClasses } from "./looks";

const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2";

export function ContactWindow({
  subtitle,
  look,
  rail,
  side = "right",
  onClose,
  children,
}: {
  /** Under the title: "Contact Support", "FAQ". */
  subtitle: string;
  look: ContactLookClasses;
  /** The sidebar stands as a 280px rail from 1280px: dock left of it. */
  rail: boolean;
  /** The side the window opens on. */
  side?: "left" | "right";
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <div
      role="dialog"
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
      className={`fixed inset-0 z-[160] flex min-w-0 flex-col sm:inset-auto sm:bottom-[calc(max(1rem,env(safe-area-inset-bottom))+128px)] sm:h-[min(640px,calc(100dvh-160px))] sm:w-[380px] sm:overflow-hidden sm:rounded-2xl animate-minty-rise motion-reduce:animate-none ${side === "left" ? "sm:left-6 sm:origin-bottom-left" : `sm:right-6 sm:origin-bottom-right ${rail ? "xl:right-[calc(280px+1.5rem)]" : ""}`} ${look.window}`}
    >
      <header
        className={`flex shrink-0 items-center gap-3 px-4 py-3 pt-[max(12px,env(safe-area-inset-top))] sm:pt-3 ${look.header}`}
      >
        <MintyAvatar size={40} />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className={`text-base font-semibold leading-6 ${look.title}`}>
            Talk to Minty
          </h2>
          <p className={`text-xs leading-4 ${look.subtitle}`}>{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={`-mr-2 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl ${FOCUS_RING} ${look.close}`}
        >
          <CloseGlyph />
        </button>
      </header>
      {children}
    </div>
  );
}
