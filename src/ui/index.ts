/**
 * The Part 14 primitives (Minty/docs/design/part-14-component-library.md), shared by every Next.js
 * app since v0.3 - lifted from minty-payment-request-web's `components/ui/`, where they were
 * built in its Part 13-15 migration (2026-10-13).
 *
 * Styled only with the semantic token utilities of `@minty/shared/tokens.css`, so an app that
 * imports this must also import that sheet and `@source` this package (README). Status tones are
 * here; which status gets which tone is each app's own map.
 */

export { Button, buttonClass, type ButtonKind } from "./Button";
export { DatePicker, type DatePickerProps } from "./DatePicker";
export { EmptyState } from "./EmptyState";
export { Field, inputClass } from "./Field";
export { FilterChip } from "./FilterChip";
export { HEADER_BACK_CLASS, HeaderBack, HeaderCompany } from "./HeaderParts";
export { Icon } from "./Icon";
export { DraftRestore } from "./DraftRestore";
export { InlineAlert, PageBanner } from "./InlineAlert";
export { Drawer, Modal } from "./Overlay";
export { PageHeader } from "./PageHeader";
export {
  PUBLISHING_HINT,
  PublishingOverlay,
  type PublishingProgress,
  type PublishingSlow,
} from "./PublishingOverlay";
export {
  SESSION_EXPIRED_TEXT,
  SESSION_EXPIRED_TITLE,
  SessionExpiredDialog,
  SessionExpiredHost,
} from "./SessionExpired";
export { SegmentedControl } from "./SegmentedControl";
export { Skeleton } from "./Skeleton";
export { StatusPill } from "./StatusPill";
export { TONE_CLASS, type StatusTone } from "./statusTone";
export { BETA_LABEL, BetaPill } from "./BetaPill";
export {
  SHINE_BAND,
  SHINE_BAND_BETA,
  SHIMMER_BAND,
  SHIMMER_BAND_LIGHT,
  shimmerBand,
} from "./shimmer";
export { UploadBox } from "./UploadBox";

/**
 * Every file under `public/` a packaged primitive renders - the same contract as
 * `SIDEBAR_ASSETS`: Next.js cannot serve a static file out of node_modules, so each consumer
 * holds these and asserts the list against its own `public/` in a test.
 */
export const UI_ASSETS = ["/cat-hole.png"] as const;
