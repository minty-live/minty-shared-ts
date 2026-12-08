/**
 * The chat's script: a fixed conversation, no AI and no reading of free text. A reducer, so the
 * window only draws what the state says - and a chat bot can later replace this file without
 * touching the window.
 *
 *   name -> email -> company -> topic -> message
 *        -> review --(Send)--> sending -> sent | failed -> (Try again) sending
 *
 * Files (user, 2026-12-04) ride with the message: picked on its question (`addFiles` /
 * `removeFile`), shown under it and in the review, whose Edit goes back to the message.
 *
 * The owner's shape (2026-11-05): Contact Support asks one thing at a time - name,
 * email, company, then what they need help with (the topics, as rows in the chat) and the
 * message - each checked as it is typed. At the end, a review of every answer: each can be edited
 * (back to that one question, then straight back to the review) before Send.
 *
 * "Talk to Minty" opens straight on Contact Support (user, 2026-12-08: no main-topics page while it
 * is the only one), so there is no way back to topics; "Ask something else" starts over after a send.
 * "Change topic" under the message question (user, 2026-12-08) asks the topic again, the message
 * typed so far and the files kept, then comes back to the message.
 */

import {
  CONTACT_FIELDS,
  MAIN_TOPICS,
  fieldProblem,
  filesProblem,
  type ContactField,
  type MainTopic,
  type Topic,
} from "./rules";

export type ChatStep = ContactField | "review" | "sending" | "sent" | "failed";

export type Answers = {
  name: string;
  email: string;
  company: string;
  topic: Topic | null;
  message: string;
  /** Attached to the message; optional. */
  files: File[];
};

export type ChatState = {
  step: ChatStep;
  /** The main topic of this chat: Contact Support, the only one until the bot. */
  main: MainTopic;
  answers: Answers;
  /** What the composer holds for the question being asked. */
  draft: string;
  /** This question was opened from the review: answering goes straight back to it. */
  editing: boolean;
  /** The composer was left with this draft: an unfinished email now says so. */
  left: boolean;
  /** An answer was refused (empty, too long, not an email): its message now shows. */
  refused: boolean;
  /** Where the reply goes, from the server's answer once sent. */
  replyTo: string | null;
  /** The server's sentence when the send was refused or failed. */
  error: string | null;
  /** Why the last pick of files was refused (that pick is dropped, the files before it kept). */
  filesError: string | null;
};

export type ChatEvent =
  | { type: "type"; draft: string }
  | { type: "leave" }
  /** Answer the question being asked: the draft, or `value` (a suggestion chip). */
  | { type: "answer"; value?: string }
  | { type: "pickTopic"; topic: Topic }
  | { type: "addFiles"; files: File[] }
  | { type: "removeFile"; index: number }
  | { type: "editField"; field: ContactField }
  /** From the message question: ask the topic again, keeping what is typed. */
  | { type: "changeTopic" }
  | { type: "send" }
  | { type: "sent"; replyTo: string | null }
  | { type: "failed"; error: string }
  | { type: "reset" };

const EMPTY: Answers = { name: "", email: "", company: "", topic: null, message: "", files: [] };

export const START: ChatState = {
  step: "name",
  main: MAIN_TOPICS[0],
  answers: EMPTY,
  draft: "",
  editing: false,
  left: false,
  refused: false,
  replyTo: null,
  error: null,
  filesError: null,
};

const isField = (step: ChatStep): step is ContactField =>
  (CONTACT_FIELDS as readonly string[]).includes(step);

/** Ask `field`, its earlier answer as the starting text. */
function ask(state: ChatState, field: ContactField | "review", editing = false): ChatState {
  const draft = field === "review" || field === "topic" ? "" : state.answers[field];
  return { ...state, step: field, draft, editing, left: false, refused: false, filesError: null };
}

/** After `field`: the next question, or the review once everything is in (or when editing). */
function next(state: ChatState, field: ContactField): ChatState {
  if (state.editing) return ask(state, "review");
  const at = CONTACT_FIELDS.indexOf(field);
  return ask(state, CONTACT_FIELDS[at + 1] ?? "review");
}

export function chatReducer(state: ChatState, event: ChatEvent): ChatState {
  switch (event.type) {
    case "type":
      return { ...state, draft: event.draft };
    case "leave":
      return { ...state, left: true };
    case "answer": {
      const field = state.step;
      if (!isField(field) || field === "topic") return state;
      const value = (event.value ?? state.draft).trim();
      if (fieldProblem(field, value, "submitted"))
        return { ...state, draft: event.value ?? state.draft, refused: true };
      return next({ ...state, answers: { ...state.answers, [field]: value } }, field);
    }
    case "pickTopic":
      return state.step === "topic"
        ? next({ ...state, answers: { ...state.answers, topic: event.topic } }, "topic")
        : state;
    case "addFiles": {
      if (state.step !== "message" || event.files.length === 0) return state;
      const files = [...state.answers.files, ...event.files];
      const problem = filesProblem(files);
      return problem
        ? { ...state, filesError: problem }
        : { ...state, answers: { ...state.answers, files }, filesError: null };
    }
    case "removeFile":
      return state.step === "message"
        ? {
            ...state,
            answers: {
              ...state.answers,
              files: state.answers.files.filter((_, i) => i !== event.index),
            },
            filesError: null,
          }
        : state;
    case "changeTopic":
      return state.step === "message" && !state.editing
        ? ask({ ...state, answers: { ...state.answers, message: state.draft } }, "topic")
        : state;
    case "editField":
      return state.step === "review" || state.step === "failed"
        ? ask(state, event.field, true)
        : state;
    case "send":
      return state.step === "review" || state.step === "failed"
        ? { ...state, step: "sending", error: null }
        : state;
    case "sent":
      return { ...state, step: "sent", replyTo: event.replyTo };
    case "failed":
      return { ...state, step: "failed", error: event.error };
    case "reset":
      return START;
  }
}

/** "Olive" from "Olive Vine"; "" when the name is unknown. */
export function firstName(name: string | null | undefined): string {
  return (name ?? "").trim().split(/\s+/)[0] ?? "";
}
