"use client";

/**
 * My Profile's Communication preferences (the T&C rework, 2026-12-03; its plan's section f): the
 * Marketing emails switch, saved at once. The wording is the plan's; the record (one
 * `marketing_consent` row per change, source "profile") is accounts-api's. Only drawn when the
 * profile says where the switch stands (`user.marketing`).
 */

import { useId } from "react";

import type { ProfileLookClasses } from "./looks";

export const COMMUNICATION_COPY = {
  title: "Communication preferences",
  label: "Marketing emails",
  text: "Receive news, product updates, tips and offers about Minty products and services by email.",
} as const;

export function CommunicationCard({
  on,
  saving,
  onChange,
  look: L,
}: {
  on: boolean;
  saving: boolean;
  onChange: (on: boolean) => void;
  look: ProfileLookClasses;
}) {
  const labelId = useId();
  const textId = useId();
  return (
    <section aria-label={COMMUNICATION_COPY.title} className="mt-8">
      <h3 className={L.overviewTitle}>{COMMUNICATION_COPY.title}</h3>
      <div className={`${L.card} mt-2.5 flex items-start gap-4`}>
        <div className="min-w-0 flex-1">
          <p id={labelId} className={L.value}>
            {COMMUNICATION_COPY.label}
          </p>
          <p id={textId} className={`${L.label} mt-1`}>
            {COMMUNICATION_COPY.text}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby={labelId}
          aria-describedby={textId}
          aria-busy={saving || undefined}
          disabled={saving}
          onClick={() => onChange(!on)}
          // 44px to tap; the track inside is 24px tall.
          className="-mr-1.5 -mt-2.5 inline-flex h-11 w-14 shrink-0 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-border-focus disabled:opacity-60"
        >
          <span
            aria-hidden="true"
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              on ? "bg-action-tick" : "bg-border-input"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-surface-card shadow transition-transform ${
                on ? "translate-x-[22px]" : "translate-x-0.5"
              }`}
            />
          </span>
        </button>
      </div>
    </section>
  );
}
