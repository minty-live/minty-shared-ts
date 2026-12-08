"use client";

/**
 * A file attached in the chat, full screen (user, 2026-12-08: tapping a chip previews it; every
 * uploaded file opens full screen in the app, never a new tab). Photos and PDFs are viewed - as
 * Petty Cash's receipts and Payment Request's attachments are; any other file (a spreadsheet, CSV
 * or Word file) is attachment only, so its chip offers no preview (`previewKind` is null).
 *
 * The same dark frame as `../filePreview`'s AttachmentFullScreenViewer. A photo is drawn here, with
 * the chat's own sentence when the browser cannot draw it (an iPhone HEIC outside Safari); a PDF
 * goes through the shared pdf.js viewer, loaded only when one is opened so the chat never carries
 * pdf.js - which needs the app's file-preview host and its /pdfjs assets (every app with the chat).
 *
 * The caller owns the object URL and stops rendering this in the commit that revokes it. Escape is
 * a capture-phase window listener so it closes this layer only, never the chat underneath.
 */

import { Suspense, lazy, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { formatFileSize } from "../lib/fileSize";
import { pushAppScrollLock } from "../lib/scrollLock";
import { CloseGlyph } from "./glyphs";

const PdfJsCanvasPreview = lazy(() =>
  import("../filePreview/PdfPreview").then((m) => ({ default: m.PdfJsCanvasPreview })),
);

const PHOTO_EXT = new Set(["jpg", "jpeg", "png", "webp", "heic", "heif"]);

/** What a picked file previews as, or null when it is attachment only. */
export function previewKind(file: File): "photo" | "pdf" | null {
  const type = file.type.trim().toLowerCase();
  const ext = file.name.trim().split(".").pop()?.toLowerCase() ?? "";
  if (type.startsWith("image/") || PHOTO_EXT.has(ext)) return "photo";
  if (type === "application/pdf" || ext === "pdf") return "pdf";
  return null;
}

export function AttachmentPeek({
  file,
  url,
  onClose,
}: {
  file: File;
  /** The file's object URL, made and revoked by the caller. */
  url: string;
  onClose: () => void;
}) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const kind = previewKind(file);
  const [failed, setFailed] = useState(false);

  useEffect(() => pushAppScrollLock(), []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => {
      if (opener && opener.isConnected) opener.focus();
    };
  }, []);

  // Tab stays inside: Close, and whatever the PDF viewer offers (its password box).
  const trapTab = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab") return;
    const all = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>(
        "button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])",
      ),
    );
    if (all.length === 0) return;
    const first = all[0];
    const last = all[all.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const card = (sentence: string) => (
    <div className="m-auto flex max-w-sm flex-col items-center gap-2 rounded-lg bg-surface-card px-6 py-8 text-center">
      <p className="break-all text-sm font-medium text-text-primary">{file.name}</p>
      <p className="text-sm text-text-secondary">{sentence}</p>
    </div>
  );

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onKeyDown={trapTab}
      className="fixed inset-0 z-[340] flex flex-col bg-black/90 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex min-w-0 shrink-0 items-center justify-between gap-2 px-3 py-2">
        <p className="flex min-w-0 items-baseline gap-2 text-sm font-medium text-white/95">
          <span id={titleId} className="sr-only">
            Preview of {file.name}
          </span>
          <span className="min-w-0 truncate" title={file.name} aria-hidden>
            {file.name}
          </span>
          <span className="shrink-0 text-xs text-white/70">{formatFileSize(file.size)}</span>
        </p>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close preview"
          className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <CloseGlyph />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 overflow-auto px-2 pb-4">
        {kind === "photo" ? (
          failed ? (
            card("This photo can't be shown here. It will still be sent.")
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- a packaged component cannot use next/image's loader config
            <img
              src={url}
              alt={file.name}
              draggable={false}
              onError={() => setFailed(true)}
              className="m-auto block max-h-full max-w-full rounded-lg bg-surface-card object-contain"
            />
          )
        ) : kind === "pdf" ? (
          <div className="mx-auto h-fit w-full max-w-5xl overflow-hidden rounded-lg bg-surface-card">
            <Suspense
              fallback={<p className="p-6 text-sm text-text-secondary">Loading preview…</p>}
            >
              <PdfJsCanvasPreview
                src={url}
                title={file.name}
                className="w-full"
                maxPageWidthCssPx={1200}
              />
            </Suspense>
          </div>
        ) : (
          card("This file can't be previewed here. It will still be sent.")
        )}
      </div>
    </div>,
    document.body,
  );
}
