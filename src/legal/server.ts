// `@minty/shared/legal/server` (v0.57): the registry - every published version's text, fingerprint,
// date and the current versions. SERVER ONLY (it hashes with `node:crypto`): a route handler or a
// server component, never a "use client" file.
export {
  CURRENT_BETA_TRANSITION_VERSION,
  CURRENT_COOKIES_VERSION,
  CURRENT_PRIVACY_VERSION,
  CURRENT_TERMS_VERSION,
  SHOW_DRAFT_BANNER,
  allVersions,
  currentVersion,
  fingerprint,
  getCurrent,
  getDocument,
  getSource,
  normalise,
  pinnedHash,
  verifyPinnedHashes,
} from "./registry";
