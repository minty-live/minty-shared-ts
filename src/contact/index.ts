/**
 * The "Talk to Minty" cat and chat (v0.14): a pop-up on the cat at the bottom right, and a scripted
 * chat that emails the team through the app's own `send`. v0.15: it leaves room for itself at the
 * end of a page that scrolls, tucks away to a tab on the edge, and can be dragged anywhere. An app imports from here, never from
 * the files.
 */

export {
  BOOKING_URL,
  ContactLauncher,
  type ContactLauncherProps,
  type ContactMessage,
  type ContactReceipt,
  contactFormData,
} from "./ContactLauncher";
export { useContactActions, useContactTip, type ContactAction } from "./actions";
export { CONTACT_ASSETS } from "./assets";
export { CONTACT_LOOK, type ContactLookClasses } from "./looks";
export {
  CONTACT_FIELDS,
  FIELD_LABELS,
  FILES_ACCEPT,
  FILES_MAX,
  FILES_MAX_BYTES,
  FILE_EXTENSIONS,
  MAIN_TOPICS,
  MESSAGE_MAX,
  TOPICS,
  fieldProblem,
  filesProblem,
  messageProblem,
  topicProblem,
  type ContactField,
  type MainTopic,
  type Topic,
} from "./rules";
