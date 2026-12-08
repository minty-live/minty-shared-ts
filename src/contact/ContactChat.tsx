"use client";

/**
 * The "Talk to Minty" chat window (`./script.ts` decides what is shown). A full-screen sheet on a
 * phone; from `sm` a 380px panel docked above the cat.
 *
 * The owner's shape (2026-11-05), opened straight on Contact Support (user, 2026-12-08: no
 * main-topics page while it is the only one): it asks one question at a time - name, email, company,
 * then the topics (rows in the conversation) and the message - each answer checked as it is
 * typed, the email most of all. Then a review: every answer with its own Edit, and Send. The
 * composer sits at the bottom, with "Ask something else" after a send. The header's back arrow
 * (owner, 2026-11-05 - it was a "Change topic" button at the bottom) goes back to the main
 * topics from anywhere in a topic's chat before the send, keeping the answers.
 *
 * Files (user, 2026-12-04): a paperclip beside the message box picks up to five (`FILES_MAX`);
 * they show as removable chips under it, as a line after the message, and as the review's Files
 * row, whose Edit goes back to the message question. Tapping a chip opens it full screen
 * (`./AttachmentPeek`, user, 2026-12-08) when it is a photo or PDF; any other file is attachment
 * only. A screenshot pasted into the message box is attached too (`pastedFiles`).
 *
 * Non-modal, like any chat: the page stays usable beside it on a computer. Focus moves to what the
 * step asks for, so a keyboard or screen-reader user is always at the question; Escape closes and
 * the launcher gives the focus back to the cat. The conversation is a polite live region.
 *
 * Motion: the window rises out of the cat, each new line pops in, rows lift on hover and press
 * in, the typing dots bounce. None of it under reduced motion (`POP`, `PRESS`, `DOT`).
 */

import { Fragment, useEffect, useId, useRef, useState, type Dispatch, type ReactNode } from "react";

import { EMAIL_ASCII_HINT, useEmailInput } from "../lib/emailInput";
import { formatFileSize } from "../lib/fileSize";
import { AttachmentPeek, previewKind } from "./AttachmentPeek";
import { CloseGlyph, PaperclipGlyph, SendGlyph } from "./glyphs";
import { ContactWindow } from "./ContactWindow";
import type { ContactLookClasses } from "./looks";
import {
  CONTACT_FIELDS,
  FIELD_LABELS,
  FILES_ACCEPT,
  FILES_MAX,
  MESSAGE_MAX,
  TOPICS,
  fieldProblem,
  type ContactField,
} from "./rules";
import { firstName, type ChatEvent, type ChatState } from "./script";

const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2";
/** A new line or control popping in. */
const POP = "animate-minty-pop motion-reduce:animate-none";
/** The typing dots: a gentle bounce, or still. */
const DOT = "animate-minty-dot motion-reduce:animate-none";
/** Lift on hover, press in on a tap. */
const PRESS =
  "transition-[transform,background-color,border-color] duration-150 hover:-translate-y-px active:translate-y-0 active:scale-[0.97] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100";

/** What Minty asks for each answer - and, from the review, when it is being changed. */
function question(field: ContactField, state: ChatState): string {
  if (state.editing) {
    return field === "topic"
      ? "Sure. Which topic fits best?"
      : `Sure. What should the ${FIELD_LABELS[field].toLowerCase()} be?`;
  }
  switch (field) {
    case "name":
      return "First, what's your name?";
    case "email": {
      const first = firstName(state.answers.name);
      return `Thanks${first ? `, ${first}` : ""}! What email should we reply to?`;
    }
    case "company":
      return "Which company is this about?";
    case "topic":
      return "What do you need help with?";
    case "message":
      return "Tell me a little more. What's happening?";
  }
}

/**
 * The files a paste into the message box carries - a screenshot from the clipboard (user,
 * 2026-12-08) - or none when it carries text too (cells copied from a spreadsheet come with a
 * picture of themselves; the text is what was meant). A browser names every pasted picture
 * "image.png", so each is named "Pasted image N", numbered on from the ones attached.
 */
function pastedFiles(data: DataTransfer, attached: File[]): File[] {
  const picked = Array.from(data.files ?? []);
  if (picked.length === 0 || data.getData("text/plain")) return [];
  let n = Math.max(
    0,
    ...attached.map((f) => Number(/^Pasted image (\d+)\./.exec(f.name)?.[1] ?? 0)),
  );
  return picked.map((f) => {
    if (!f.type.startsWith("image/")) return f;
    n += 1;
    const ext = f.name.includes(".") ? f.name.split(".").pop() : f.type.slice("image/".length);
    return new File([f], `Pasted image ${n}.${ext}`, {
      type: f.type,
      lastModified: f.lastModified,
    });
  });
}

const COMPOSER_LABEL: Record<Exclude<ContactField, "topic">, string> = {
  name: "Your name",
  email: "Your email",
  company: "Your company",
  message: "Your message",
};

export function ContactChat({
  state,
  dispatch,
  name,
  suggestions,
  look,
  rail,
  side = "right",
  onClose,
  onSend,
  draftNotice,
}: {
  state: ChatState;
  dispatch: Dispatch<ChatEvent>;
  /** The viewer's first name, or "" when unknown. */
  name: string;
  /** One-tap answers the app already knows: the viewer's name and email, the company it is in. */
  suggestions: { name?: string; email?: string; company?: string };
  look: ContactLookClasses;
  /** The sidebar stands as a 280px rail from 1280px: dock left of it. */
  rail: boolean;
  /** The side the viewer has put the cat on: the window opens on that side too. */
  side?: "left" | "right";
  onClose: () => void;
  onSend: () => void;
  /** Puts an auto-saved message back (`DraftRestore`), when there is one; draws nothing. */
  draftNotice?: ReactNode;
}) {
  const composerId = useId();
  const problemId = useId();
  const filesProblemId = useId();
  const picker = useRef<HTMLInputElement>(null);
  const firstTopic = useRef<HTMLButtonElement>(null);
  const composer = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const sendButton = useRef<HTMLButtonElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const askElse = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const email = useEmailInput((value) => dispatch({ type: "type", draft: value }));
  /** The attached file shown full screen, from its chip (user, 2026-12-08). */
  const [peek, setPeek] = useState<{ file: File; url: string } | null>(null);
  // Its object URL: made on the tap, revoked on close - or when the chat goes with it open.
  const peekUrl = useRef<string | null>(null);
  const openPeek = (file: File) => {
    const url = URL.createObjectURL(file);
    peekUrl.current = url;
    setPeek({ file, url });
  };
  const closePeek = () => {
    if (peekUrl.current) URL.revokeObjectURL(peekUrl.current);
    peekUrl.current = null;
    setPeek(null);
  };
  useEffect(
    () => () => {
      if (peekUrl.current) URL.revokeObjectURL(peekUrl.current);
    },
    [],
  );

  const step = state.step;
  const asking = step === "name" || step === "email" || step === "company" || step === "message";
  const stage = state.refused ? "submitted" : state.left ? "left" : "typing";
  // The email box drops a non-English character as it is typed, so its hint comes from the strip.
  const problem = !asking
    ? null
    : step === "email" && email.rejected
      ? EMAIL_ASCII_HINT
      : fieldProblem(step, state.draft, stage);
  const done = step === "review" || step === "sending" || step === "sent" || step === "failed";

  // Focus follows the question being asked.
  useEffect(() => {
    if (step === "topic") firstTopic.current?.focus();
    else if (asking) composer.current?.focus();
    else if (step === "review") sendButton.current?.focus();
    else if (step === "failed") retryButton.current?.focus();
    else if (step === "sent") askElse.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on a new question only
  }, [step, state.editing]);

  // The newest line in view.
  useEffect(() => {
    const el = log.current;
    if (el && typeof el.scrollTo === "function") el.scrollTo({ top: el.scrollHeight });
  }, [step, state.editing]);

  const minty = `max-w-[85%] origin-bottom-left self-start rounded-xl rounded-bl-sm px-3.5 py-2.5 text-sm leading-5 ${POP} ${look.minty}`;
  const me = `max-w-[85%] origin-bottom-right self-end whitespace-pre-wrap break-words rounded-xl rounded-br-sm px-3.5 py-2.5 text-sm leading-5 ${POP} ${look.me}`;
  const button = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold ${FOCUS_RING} ${PRESS}`;
  const row = `flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2 text-left text-sm font-medium ${FOCUS_RING} ${PRESS} ${look.row}`;
  const chip = `min-h-11 cursor-pointer rounded-xl px-3.5 text-sm font-medium ${FOCUS_RING} ${PRESS} ${look.chip}`;
  const footerButton = `min-h-11 cursor-pointer rounded-xl px-3 text-sm font-semibold ${FOCUS_RING} ${PRESS} ${look.footerAction}`;

  // The questions already answered, each with its answer - all of them once the review is
  // reached or one answer is being changed from it.
  const at = CONTACT_FIELDS.indexOf(step as ContactField);
  const answered = CONTACT_FIELDS.filter((field, i) =>
    done || state.editing ? Boolean(state.answers[field]) : at > i,
  );
  const shown = (field: ContactField) => state.answers[field] ?? "";
  const files = state.answers.files;
  const editButton = `-my-1 min-h-11 shrink-0 cursor-pointer rounded-xl px-3 text-sm font-semibold ${FOCUS_RING} ${PRESS} ${look.footerAction}`;

  const transcript: ReactNode = (
    <>
      <p className={minty}>
        {name ? `Hi ${name}! ` : "Hi! "}I&apos;ll take a few details so the team can reply.
      </p>
      {answered.map((field) => (
        <Fragment key={field}>
          <p className={minty}>{question(field, { ...state, editing: false })}</p>
          <p className={me}>{shown(field)}</p>
          {field === "message" && files.length > 0 ? (
            <p className={me}>Attached: {files.map((f) => f.name).join(", ")}</p>
          ) : null}
        </Fragment>
      ))}
      {!done ? <p className={minty}>{question(step as ContactField, state)}</p> : null}
      {step === "message" && !state.editing ? (
        // a small way back to the topics (user, 2026-12-08); the message and files are kept
        <button
          type="button"
          onClick={() => dispatch({ type: "changeTopic" })}
          className={`-mt-2 min-h-11 self-start cursor-pointer rounded-xl px-3 text-xs font-semibold ${FOCUS_RING} ${PRESS} ${POP} ${look.footerAction}`}
        >
          Change topic
        </button>
      ) : null}
      {step === "topic" ? (
        <div className={`grid grid-cols-2 gap-1.5 ${POP}`} role="group" aria-label="Topics">
          {TOPICS.map((topic, i) => (
            <button
              key={topic}
              ref={i === 0 ? firstTopic : undefined}
              type="button"
              aria-pressed={state.answers.topic === topic}
              onClick={() => dispatch({ type: "pickTopic", topic })}
              className={`${row} ${state.answers.topic === topic ? look.rowSelected : ""}`}
            >
              {topic}
            </button>
          ))}
        </div>
      ) : null}
      {done ? (
        <>
          <p className={minty}>Here&apos;s what I&apos;ll send. Change anything before it goes.</p>
          <dl
            aria-label="Your answers"
            className={`flex flex-col gap-0.5 rounded-xl p-1.5 ${POP} ${look.review}`}
          >
            {CONTACT_FIELDS.map((field) => (
              <div key={field} className="flex items-start gap-2 px-2 py-1.5">
                <div className="min-w-0 flex-1">
                  <dt className={`text-xs leading-4 ${look.label}`}>{FIELD_LABELS[field]}</dt>
                  <dd
                    className={`mt-0.5 whitespace-pre-wrap break-words text-sm leading-5 ${look.title}`}
                  >
                    {shown(field)}
                  </dd>
                </div>
                {step === "review" || step === "failed" ? (
                  <button
                    type="button"
                    aria-label={`Edit ${FIELD_LABELS[field].toLowerCase()}`}
                    onClick={() => dispatch({ type: "editField", field })}
                    className={editButton}
                  >
                    Edit
                  </button>
                ) : null}
              </div>
            ))}
            <div className="flex items-start gap-2 px-2 py-1.5">
              <div className="min-w-0 flex-1">
                <dt className={`text-xs leading-4 ${look.label}`}>Files</dt>
                <dd
                  className={`mt-0.5 whitespace-pre-wrap break-words text-sm leading-5 ${look.title}`}
                >
                  {files.length ? files.map((f) => f.name).join("\n") : "None"}
                </dd>
              </div>
              {step === "review" || step === "failed" ? (
                <button
                  type="button"
                  aria-label="Edit files"
                  onClick={() => dispatch({ type: "editField", field: "message" })}
                  className={editButton}
                >
                  Edit
                </button>
              ) : null}
            </div>
          </dl>
        </>
      ) : null}
      {step === "review" ? (
        <button
          ref={sendButton}
          type="button"
          onClick={onSend}
          className={`${button} self-stretch ${POP} ${look.primary}`}
        >
          Send
        </button>
      ) : null}
      {step === "sending" ? (
        <p className={`${minty} inline-flex items-center gap-1`} aria-label="Minty is sending">
          <span className={`size-1.5 rounded-full ${DOT} ${look.dot}`} />
          <span className={`size-1.5 rounded-full [animation-delay:150ms] ${DOT} ${look.dot}`} />
          <span className={`size-1.5 rounded-full [animation-delay:300ms] ${DOT} ${look.dot}`} />
        </p>
      ) : null}
      {step === "sent" ? (
        <p className={minty}>
          Sent! We&apos;ll reply to {state.replyTo ?? state.answers.email}, usually within one
          business day.
        </p>
      ) : null}
      {step === "failed" ? (
        <>
          <p className={minty}>{state.error}</p>
          <button
            ref={retryButton}
            type="button"
            onClick={onSend}
            className={`${button} self-stretch ${POP} ${look.primary}`}
          >
            Try again
          </button>
        </>
      ) : null}
    </>
  );

  const suggestion =
    step === "name" || step === "email" || step === "company" ? suggestions[step] : undefined;
  const inputClass = `min-h-11 min-w-0 flex-1 rounded-xl px-3 py-2.5 text-sm leading-5 outline-none ${look.field} ${problem ? look.fieldInvalid : ""}`;
  const describe = {
    "aria-required": true,
    "aria-invalid": problem ? true : undefined,
    "aria-describedby": problem ? problemId : undefined,
  } as const;

  return (
    <ContactWindow subtitle={state.main} look={look} rail={rail} side={side} onClose={onClose}>
      <div
        ref={log}
        role="log"
        aria-live="polite"
        aria-label="Conversation with Minty"
        className="flex min-h-24 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4"
      >
        {transcript}
      </div>

      {!asking && step !== "sent" ? null : (
        <div
          className={`flex shrink-0 flex-col gap-2 px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:pb-3 ${look.composer}`}
        >
          {asking ? (
            <form
              key={`${step}-${state.editing}`}
              className={POP}
              onSubmit={(e) => {
                e.preventDefault();
                dispatch({ type: "answer" });
                composer.current?.focus();
              }}
            >
              {step === "message" ? draftNotice : null}
              {suggestion && suggestion !== state.draft.trim() ? (
                <button
                  type="button"
                  onClick={() => dispatch({ type: "answer", value: suggestion })}
                  className={`${chip} mb-2`}
                >
                  {suggestion}
                </button>
              ) : null}
              <label
                htmlFor={composerId}
                className={`mb-1 block text-xs font-medium ${look.label}`}
              >
                {COMPOSER_LABEL[step]}
              </label>
              <div className="flex items-end gap-2">
                {step === "message" ? (
                  <textarea
                    ref={composer}
                    id={composerId}
                    rows={3}
                    value={state.draft}
                    {...describe}
                    onChange={(e) => dispatch({ type: "type", draft: e.target.value })}
                    onPaste={(e) => {
                      const pasted = pastedFiles(e.clipboardData, files);
                      if (pasted.length === 0) return;
                      e.preventDefault();
                      dispatch({ type: "addFiles", files: pasted });
                    }}
                    onBlur={() => dispatch({ type: "leave" })}
                    className={`${inputClass} resize-none`}
                  />
                ) : (
                  <input
                    ref={composer}
                    id={composerId}
                    type="text"
                    value={state.draft}
                    autoComplete={
                      step === "name" ? "name" : step === "company" ? "organization" : undefined
                    }
                    {...describe}
                    onChange={(e) => dispatch({ type: "type", draft: e.target.value })}
                    {...(step === "email" ? email.props : {})}
                    onBlur={() => dispatch({ type: "leave" })}
                    className={inputClass}
                  />
                )}
                {step === "message" ? (
                  <>
                    <input
                      ref={picker}
                      type="file"
                      multiple
                      accept={FILES_ACCEPT}
                      tabIndex={-1}
                      aria-hidden="true"
                      className="sr-only"
                      onChange={(e) => {
                        const picked = Array.from(e.target.files ?? []);
                        // the same file can be picked again after a remove
                        e.target.value = "";
                        dispatch({ type: "addFiles", files: picked });
                      }}
                    />
                    <button
                      type="button"
                      aria-label="Attach files"
                      aria-describedby={state.filesError ? filesProblemId : undefined}
                      onClick={() => picker.current?.click()}
                      className={`inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl ${FOCUS_RING} ${PRESS} ${look.secondary}`}
                    >
                      <PaperclipGlyph />
                    </button>
                  </>
                ) : null}
                <button
                  type="submit"
                  aria-label={state.editing ? "Save answer" : "Send answer"}
                  className={`inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl ${FOCUS_RING} ${PRESS} ${look.primary}`}
                >
                  <SendGlyph />
                </button>
              </div>
              <div className="mt-1 flex items-start justify-between gap-3">
                <p id={problemId} className={`min-w-0 text-xs leading-4 ${look.problem}`}>
                  {problem}
                </p>
                {step === "message" ? (
                  <p className={`flex shrink-0 gap-3 text-xs leading-4 ${look.counter}`}>
                    {files.length > 0 ? (
                      <span>{`${files.length} / ${FILES_MAX} files`}</span>
                    ) : null}
                    <span>
                      {state.draft.trim().length.toLocaleString("en-US")} /{" "}
                      {MESSAGE_MAX.toLocaleString("en-US")}
                    </span>
                  </p>
                ) : null}
              </div>
              {step === "message" ? (
                <p
                  id={filesProblemId}
                  aria-live="polite"
                  className={`text-xs leading-4 empty:hidden ${look.problem}`}
                >
                  {state.filesError}
                </p>
              ) : null}
              {step === "message" && files.length > 0 ? (
                <ul aria-label="Attached files" className="mt-2 flex flex-wrap gap-1.5">
                  {files.map((f, i) => (
                    <li
                      key={`${i}-${f.name}`}
                      className={`inline-flex h-11 max-w-full items-center rounded-xl text-sm ${look.review}`}
                    >
                      {previewKind(f) ? (
                        <button
                          type="button"
                          aria-label={`Preview ${f.name}`}
                          onClick={() => openPeek(f)}
                          className={`inline-flex h-11 min-w-0 cursor-pointer items-center gap-1.5 rounded-xl pl-3 pr-1.5 ${FOCUS_RING} ${look.close}`}
                        >
                          <span className={`min-w-0 truncate ${look.title}`}>{f.name}</span>
                          <span className={`shrink-0 text-xs ${look.counter}`}>
                            {formatFileSize(f.size)}
                          </span>
                        </button>
                      ) : (
                        <span className="inline-flex min-w-0 items-center gap-1.5 pl-3 pr-1.5">
                          <span className={`min-w-0 truncate ${look.title}`}>{f.name}</span>
                          <span className={`shrink-0 text-xs ${look.counter}`}>
                            {formatFileSize(f.size)}
                          </span>
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label={`Remove ${f.name}`}
                        onClick={() => dispatch({ type: "removeFile", index: i })}
                        className={`inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl ${FOCUS_RING} ${look.close}`}
                      >
                        <CloseGlyph />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </form>
          ) : null}

          {step === "sent" ? (
            <div className="flex">
              <button
                ref={askElse}
                type="button"
                onClick={() => dispatch({ type: "reset" })}
                className={footerButton}
              >
                Ask something else
              </button>
            </div>
          ) : null}
        </div>
      )}
      {peek ? <AttachmentPeek file={peek.file} url={peek.url} onClose={closePeek} /> : null}
    </ContactWindow>
  );
}
