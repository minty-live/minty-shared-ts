// The document reader - reading an attached receipt or invoice with the model and filling the
// form's empty fields as suggestions (owner, 2026-11-04). The rules (`core`), the read (`useDocumentReader`)
// and the classic-look pieces; each app keeps its own fields and words.

export * from "./allowance";
export * from "./core";
export * from "./pieces";
export * from "./quality";
export * from "./readingCat";
export {
  _setMinReadingMsForTests,
  MIN_READING_MS,
  useDocumentReader,
  type DocumentReaderOptions,
} from "./useDocumentReader";
