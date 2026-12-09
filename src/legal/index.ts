// `@minty/shared/legal` (v0.57): the legal documents' kinds and types, and the renderer - safe in a
// client component. The texts, versions and fingerprints are `@minty/shared/legal/server`.
export {
  BETA_TRANSITION,
  COOKIES,
  DOCUMENT_KINDS,
  PRIVACY,
  TERMS,
  isDocumentKind,
  type DocumentKind,
  type LegalDocumentBody,
} from "./document";
export { renderMarkdown } from "./render";
