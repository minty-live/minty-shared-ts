"use client";

/**
 * The FAQ in Minty's window (user, 2026-12-08: an "FAQ" line under "Talk to Minty" in the cat's
 * pop-up, opening inside the window, never leaving the page). The questions and answers are
 * `../faq` - the same list minty-www's /resources/faq shows, so the two never differ.
 *
 * Grouped, the app's own group first (Petty Cash in Petty Cash, Payment Request in Payment
 * Request); each question a row that opens its answer under it, one at a time. "Still need help?"
 * at the bottom switches the window to the chat.
 */

import { Fragment, useEffect, useId, useRef, useState } from "react";

import { FAQ, FAQ_GROUPS, ROLES, type FaqBlock, type FaqGroup } from "../faq";
import { ContactWindow } from "./ContactWindow";
import type { ContactLookClasses } from "./looks";

const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2";

/** The group each app puts first. */
const APP_GROUP: Record<string, FaqGroup> = {
  "minty-petty-cash-web": "petty-cash",
  "minty-payment-request-web": "payment-request",
};

/** The groups in the order this app shows them. */
export function faqGroupsFor(app: string): typeof FAQ_GROUPS {
  const first = APP_GROUP[app];
  if (!first) return FAQ_GROUPS;
  return [...FAQ_GROUPS.filter((g) => g.id === first), ...FAQ_GROUPS.filter((g) => g.id !== first)];
}

const ROLE_LABEL: Record<(typeof ROLES)[number], string> = {
  CASHIER: "Cashier",
  "SHOP MANAGER": "Shop manager",
  ACCOUNTANT: "Accountant",
  ADMIN: "Admin",
};

function Block({ block, look }: { block: FaqBlock; look: ContactLookClasses }) {
  switch (block.type) {
    case "p":
      return <p>{block.text}</p>;
    case "p-strong":
      return <p className="font-semibold">{block.text}</p>;
    case "ul":
      return (
        <ul className="list-disc space-y-1 pl-5">
          {block.items.map((item, i) => (
            <li key={i}>
              {typeof item === "string" ? (
                item
              ) : (
                <>
                  <span className="font-semibold">{item.strong}</span> {item.text}
                </>
              )}
            </li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol className="list-decimal space-y-1 pl-5">
          {block.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ol>
      );
    case "permissions-table":
      return (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[20rem] border-collapse text-xs">
            <thead>
              <tr className={look.label}>
                <th scope="col" className="py-1 pr-2 text-left font-medium">
                  Who can
                </th>
                {ROLES.map((role) => (
                  <th key={role} scope="col" className="px-1 py-1 text-center font-medium">
                    {ROLE_LABEL[role]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.permissions.map((row) => (
                <tr key={row.name} className={look.footer}>
                  <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                    {row.name}
                  </th>
                  {ROLES.map((role) => (
                    <td key={role} className="px-1 py-1.5 text-center">
                      {row.roles[role] ? "Yes" : "No"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

export function FaqPanel({
  app,
  look,
  rail,
  side,
  onClose,
  onTalk,
}: {
  /** The host's app name: its own group comes first. */
  app: string;
  look: ContactLookClasses;
  rail: boolean;
  side?: "left" | "right";
  onClose: () => void;
  /** "Talk to Minty" at the bottom: switch the window to the chat. */
  onTalk: () => void;
}) {
  const baseId = useId();
  const [open, setOpen] = useState<string | null>(null);
  const first = useRef<HTMLButtonElement>(null);
  const groups = faqGroupsFor(app);

  useEffect(() => {
    first.current?.focus();
  }, []);

  const firstId = groups.flatMap((g) => FAQ.filter((item) => item.group === g.id))[0]?.id;
  return (
    <ContactWindow subtitle="FAQ" look={look} rail={rail} side={side} onClose={onClose}>
      <div className="flex min-h-24 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
        {groups.map((group) => {
          const items = FAQ.filter((item) => item.group === group.id);
          if (items.length === 0) return null;
          return (
            <section key={group.id} aria-labelledby={`${baseId}-${group.id}`}>
              <h3
                id={`${baseId}-${group.id}`}
                className={`mb-1.5 text-xs font-semibold uppercase tracking-wide ${look.label}`}
              >
                {group.title}
              </h3>
              <ul className="flex flex-col gap-1.5">
                {items.map((item) => {
                  const expanded = open === item.id;
                  const answerId = `${baseId}-${item.id}`;
                  return (
                    <li key={item.id}>
                      <button
                        ref={item.id === firstId ? first : undefined}
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={answerId}
                        onClick={() => setOpen(expanded ? null : item.id)}
                        className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2 text-left text-sm font-medium ${FOCUS_RING} ${look.row} ${expanded ? look.rowSelected : ""}`}
                      >
                        <span className="min-w-0 flex-1">{item.question}</span>
                        <span
                          aria-hidden="true"
                          className={`text-lg leading-none transition-transform motion-reduce:transition-none ${expanded ? "rotate-90" : ""} ${look.rowMark}`}
                        >
                          ›
                        </span>
                      </button>
                      {expanded ? (
                        <div
                          id={answerId}
                          className={`mt-1.5 flex flex-col gap-2 rounded-xl px-3.5 py-2.5 text-sm leading-5 ${look.minty}`}
                        >
                          {item.body.map((block, i) => (
                            <Fragment key={i}>
                              <Block block={block} look={look} />
                            </Fragment>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <div
        className={`flex shrink-0 items-center justify-between gap-3 px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:pb-3 ${look.composer}`}
      >
        <p className={`text-sm ${look.label}`}>Still need help?</p>
        <button
          type="button"
          onClick={onTalk}
          className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl px-4 text-sm font-semibold ${FOCUS_RING} ${look.primary}`}
        >
          Talk to Minty
        </button>
      </div>
    </ContactWindow>
  );
}
