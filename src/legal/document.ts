/**
 * What a legal document IS, for everything that shows one (`@minty/shared/legal`).
 *
 * The Terms and Conditions, the Privacy Policy, the Cookie Policy and the Beta Transition Terms
 * live in this package since v0.57 (the user, 2026-12-09; minty-web held them from 2026-10-12):
 * the `.md` files under `documents/`, the renderer beside them and the registry
 * (`@minty/shared/legal/server`). minty-web reads them for its Terms gate and sign-up, and
 * minty-www for its Legal centre (www.dailyminty.com/legal) - one copy of every word.
 * accounts-api keeps the record (`terms_consent`) and NAMES the version a person is asked to agree
 * to, with a text-free manifest of the same fingerprints (`hub/registry.py`): "accounts-api names
 * the version, this package supplies the text".
 *
 * Types only, so a client component may import this file; the registry hashes with `node:crypto`
 * and must not be imported from one.
 */

export const TERMS = "terms";
export const PRIVACY = "privacy";
/** The Cookie Policy (2026-12-01): a page to read, never agreed to - no consent row names it. */
export const COOKIES = "cookies";
/**
 * The Beta Transition Terms (2026-12-02, T&C rework slice 5): what a beta account (one loaded
 * from the live system at the cutover) accepts, with the Terms and the Privacy Policy, at its first
 * sign-in on Daily Minty. The Legal centre lists them only once the owner says to publish
 * (minty-www's `enabled` flag). The kind is spelled as the Legal centre's address,
 * `/legal/beta-transition`.
 */
export const BETA_TRANSITION = "beta-transition";
export const DOCUMENT_KINDS = [TERMS, PRIVACY, COOKIES, BETA_TRANSITION] as const;

export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export function isDocumentKind(value: string): value is DocumentKind {
  return (DOCUMENT_KINDS as readonly string[]).includes(value);
}

/** One published version of one document, as the pages and the Terms panel read it. */
export type LegalDocumentBody = {
  kind: DocumentKind;
  /** The file's stem: `beta-1`. */
  version: string;
  /** The document as markup - `render.ts`, which escapes the source before applying any, so it
   *  is safe to inject. */
  html: string;
  /** SHA-256 of the normalised Markdown - the fingerprint a consent row is checked against. */
  sha256: string;
  /** As the registry spells it, verbatim; null when the version has no recorded date. */
  effective_date: string | null;
  /** Whether the wording is final. An unpinned version shows the draft notice. */
  is_pinned: boolean;
  /** Whether this is the version people are currently asked to agree to. */
  is_current: boolean;
  /** Whether to warn that this wording is not final. */
  show_draft_notice: boolean;
};
