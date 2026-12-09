/**
 * `texts.ts` is generated from `documents/<kind>/<version>.md` (`npm run legal:texts`): the `.md`
 * files are what people review, the module is what the apps read. This fails when the two differ -
 * a document added or changed without regenerating, or `texts.ts` edited by hand - and when a
 * document's fingerprint no longer equals its pin (`registry.test.ts` holds the pins themselves).
 */

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { isDocumentKind } from "../document";
import { fingerprint, normalise, pinnedHash } from "../registry";
import { LEGAL_TEXTS } from "../texts";

const DOCUMENTS = path.join(__dirname, "..", "documents");

function documentsOnDisk(): Record<string, string> {
  const found: Record<string, string> = {};
  for (const kind of readdirSync(DOCUMENTS)) {
    for (const file of readdirSync(path.join(DOCUMENTS, kind))) {
      if (!file.endsWith(".md")) continue;
      found[`${kind}/${file.slice(0, -3)}`] = normalise(
        readFileSync(path.join(DOCUMENTS, kind, file), "utf8"),
      );
    }
  }
  return found;
}

describe("the generated legal texts", () => {
  const onDisk = documentsOnDisk();

  it("finds the documents", () => {
    // A broken walk would pass the comparison below for the wrong reason.
    expect(Object.keys(onDisk).length).toBeGreaterThanOrEqual(6);
  });

  it("holds exactly the .md files, word for word (run `npm run legal:texts` if not)", () => {
    expect(Object.keys(LEGAL_TEXTS).sort()).toEqual(Object.keys(onDisk).sort());
    for (const [key, text] of Object.entries(onDisk)) {
      expect(LEGAL_TEXTS[key], key).toBe(text);
    }
  });

  it("names only known kinds", () => {
    for (const key of Object.keys(LEGAL_TEXTS)) {
      expect(isDocumentKind(key.split("/")[0]), key).toBe(true);
    }
  });

  it("matches every pinned fingerprint", () => {
    for (const [key, text] of Object.entries(LEGAL_TEXTS)) {
      const [kind, version] = key.split("/") as [Parameters<typeof pinnedHash>[0], string];
      const pin = pinnedHash(kind, version);
      if (pin) expect(fingerprint(text), key).toBe(pin);
    }
  });
});
