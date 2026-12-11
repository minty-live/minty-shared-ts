"use client";

/**
 * The calendar dropdown for a day (v0.65, moved from minty-onboarding-web's `MintyDatePicker`, the
 * user 2026-12-11: the hub's Petty Cash Settings asks for the start date onboarding asked for, so
 * both use one picker). Behaviour unchanged: a trigger showing "05 Sep 2026" (or the placeholder),
 * a month grid, Today and Clear; `minDate` / `maxDate` grey out the days outside them and stop the
 * month arrows there; Today never picks past `maxDate` (the server's Hong Kong today, when the
 * browser's clock is ahead); Escape or a click outside closes it.
 *
 * The look is onboarding's, in the shared colour roles (`colors.css`), so it follows light and dark:
 * the trigger is `Field`'s input (44px, radius 12, border/input, a 2px focus or danger ring).
 *
 * `value` and `onChange` are `YYYY-MM-DD` (or "" for none). A `YYYY-MM-DD` limit is read as LOCAL
 * midnight - never `new Date("YYYY-MM-DD")`, which is UTC and a day early west of Greenwich.
 * Inside a field, give it the label's id (`aria-labelledby`) and the message's (`aria-describedby`);
 * `invalid` draws the danger ring (a button takes no `aria-invalid`, so the message carries it).
 */

import { useEffect, useRef, useState } from "react";

import { formatDay } from "../lib/dates";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

/** A local calendar day as `YYYY-MM-DD` (never `toISOString`, which is UTC). */
function isoOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `YYYY-MM-DD` -> local midnight; null for anything else. */
function parseIso(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

/** A limit as a local day: `YYYY-MM-DD` at local midnight, anything else through `new Date`. */
function limitDay(limit: string | number | Date | null | undefined): Date | null {
  if (limit === null || limit === undefined || limit === "") return null;
  const date = typeof limit === "string" ? (parseIso(limit) ?? new Date(limit)) : new Date(limit);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function sameDay(a: Date | null, b: Date | null): boolean {
  return (
    !!a &&
    !!b &&
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

const TRIGGER =
  "flex h-11 w-full min-w-0 cursor-pointer items-center justify-between gap-2.5 rounded-lg bg-surface-card px-3 text-left text-body-m text-text-primary outline-none transition-colors duration-100 disabled:cursor-not-allowed disabled:bg-surface-sunk disabled:text-text-disabled";
const NAV =
  "inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-state-hover hover:text-text-link disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-text-secondary";
const FOOT_BUTTON =
  "cursor-pointer rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition-colors hover:bg-state-hover";

export type DatePickerProps = {
  /** `YYYY-MM-DD`, or empty. */
  value: string | null | undefined;
  /** The picked day as `YYYY-MM-DD`; "" after Clear. */
  onChange: (iso: string) => void;
  placeholder?: string;
  minDate?: string | number | Date | null;
  maxDate?: string | number | Date | null;
  /** The TODAY badge beside a picked today; onboarding's Opening Balance leaves it out (owner, 2026-11-26). */
  todayTag?: boolean;
  /** The Clear button under the month (default on). */
  clearable?: boolean;
  disabled?: boolean;
  /** The 2px danger ring (the caller decides when, as `Field`'s rule says). */
  invalid?: boolean;
  id?: string;
  "aria-describedby"?: string;
  "aria-labelledby"?: string;
};

export function DatePicker({
  value,
  onChange,
  placeholder = "Select a date",
  minDate,
  maxDate,
  todayTag = true,
  clearable = true,
  disabled = false,
  invalid = false,
  id,
  "aria-describedby": describedBy,
  "aria-labelledby": labelledBy,
}: DatePickerProps) {
  const selected = parseIso(value);
  const today = new Date();
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(selected || today);
  const ref = useRef<HTMLDivElement>(null);

  const minDay = limitDay(minDate);
  const maxDay = limitDay(maxDate);
  const outside = (d: Date): boolean => (!!minDay && d < minDay) || (!!maxDay && d > maxDay);
  const monthStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
  const canStepPrev = !minDay || monthStart(view) > monthStart(minDay);
  const canStepNext = !maxDay || monthStart(view) < monthStart(maxDay);
  // Today stays inside the cap (the browser's clock may be ahead of the server's Hong Kong today).
  const effectiveToday = maxDay && todayMid > maxDay ? maxDay : todayMid;

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const year = view.getFullYear();
  const month = view.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);

  const stepMonth = (dir: -1 | 1) => {
    if (dir < 0 ? !canStepPrev : !canStepNext) return;
    setView(new Date(year, month + dir, 1));
  };
  const pick = (d: Date) => {
    if (outside(d)) return;
    onChange(isoOf(d));
    setOpen(false);
  };

  const ring = invalid
    ? "border-2 border-action-danger"
    : open
      ? "border-2 border-border-focus"
      : "border border-border-input focus-visible:border-2 focus-visible:border-border-focus";

  return (
    <div className="relative w-full min-w-0" ref={ref}>
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={describedBy}
        aria-labelledby={labelledBy}
        data-date-picker-trigger=""
        className={`${TRIGGER} ${ring}`}
        onClick={() => {
          if (!open) setView(selected || effectiveToday);
          setOpen((o) => !o);
        }}
      >
        <span
          className={`min-w-0 flex-1 truncate ${selected ? "" : "text-text-muted"}`}
          data-date-picker-value=""
        >
          {selected ? formatDay(value) : placeholder}
        </span>
        {todayTag && sameDay(selected, today) ? (
          <span
            data-date-picker-today=""
            className="shrink-0 rounded-full bg-state-selected px-2.5 py-0.5 text-[11.5px] font-bold tracking-[0.02em] text-state-selected-ink uppercase"
          >
            Today
          </span>
        ) : null}
        <span
          aria-hidden
          className={`inline-flex shrink-0 ${open ? "text-text-link" : "text-text-muted"}`}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="5" width="18" height="16" rx="3" />
            <path d="M3 9h18M8 3v4M16 3v4" />
          </svg>
        </span>
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Choose a date"
          className="absolute top-[calc(100%+8px)] left-0 z-40 w-[304px] max-w-[calc(100vw-2rem)] rounded-2xl border border-border-default bg-surface-raised p-3.5 shadow-[0_18px_40px_rgba(15,23,42,0.12),0_2px_6px_rgba(15,23,42,0.05)]"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <button
              type="button"
              className={NAV}
              onClick={() => stepMonth(-1)}
              aria-label="Previous month"
              disabled={!canStepPrev}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
            <div className="text-[14.5px] font-bold text-text-primary" aria-live="polite">
              {MONTH_NAMES[month]} {year}
            </div>
            <button
              type="button"
              className={NAV}
              onClick={() => stepMonth(1)}
              aria-label="Next month"
              disabled={!canStepNext}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M9 6l6 6-6 6" />
              </svg>
            </button>
          </div>
          <div className="mb-1 grid grid-cols-7 gap-0.5" aria-hidden>
            {WEEKDAYS.map((d, i) => (
              <div
                key={i}
                className="py-1.5 text-center text-[11px] font-semibold tracking-[0.04em] text-text-muted uppercase"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {cells.map((d, i) => {
              if (d === null) return <div key={i} />;
              const isSelected = sameDay(d, selected);
              const isToday = sameDay(d, today);
              const off = outside(d);
              const look = isSelected
                ? "bg-action-primary font-bold text-action-on-primary"
                : off
                  ? "cursor-not-allowed text-text-disabled opacity-45"
                  : `text-text-primary hover:bg-state-hover hover:text-text-link${
                      isToday
                        ? " font-bold text-text-link shadow-[inset_0_0_0_1.5px_var(--color-action-primary)]"
                        : ""
                    }`;
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={formatDay(isoOf(d))}
                  aria-pressed={isSelected}
                  aria-current={isToday ? "date" : undefined}
                  className={`inline-flex aspect-square cursor-pointer items-center justify-center rounded-[10px] text-[13.5px] transition-colors active:scale-[0.92] disabled:active:scale-100 ${look}`}
                  onClick={() => pick(d)}
                  disabled={off}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>
          <div className="mt-2.5 flex justify-between gap-2 border-t border-border-subtle pt-2.5">
            <button
              type="button"
              className={`${FOOT_BUTTON} text-text-link`}
              onClick={() => pick(effectiveToday)}
            >
              Today
            </button>
            {clearable && selected ? (
              <button
                type="button"
                className={`${FOOT_BUTTON} text-text-muted`}
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
