import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Dark follows the device from launch (owner, 2026-12-04): a packaged component is dark wherever
// its roles are, so a raw white, black or hex left in one is what draws a light box on a dark page
// in every app at once. Comments are skipped; shadows keep their rgba (tokens.css's scale).

const SRC = join(__dirname, "..");

/**
 * The full-screen file viewer is dark in both themes on purpose (a photo or a PDF on black, its
 * controls in white) - the one place white and black are the design, not a leftover. The chat's
 * own full-screen preview of an attached file draws the same frame.
 */
const EXEMPT = new Set(["filePreview/FilePreview.tsx", "contact/AttachmentPeek.tsx"]);

const RAW =
  /\b(?:bg|text|border|fill|stroke|outline|divide|from|to|via|placeholder|decoration|caret|accent)-(?:white|black)\b|\b(?:bg|text|border|ring|outline|fill|stroke)-(?:gray|slate|zinc|neutral|stone|red|rose|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink)-\d|-\[#[0-9a-f]{3,8}\]/i;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : sources(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("packaged components draw in colors.css's roles", () => {
  it("never use a raw white, black, palette colour or hex class (FilePreview's dark viewer aside)", () => {
    const found: string[] = [];
    for (const file of sources(SRC)) {
      const name = relative(SRC, file).replace(/\\/g, "/");
      if (EXEMPT.has(name)) continue;
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
          if (RAW.test(line.replace(/shadow-\[[^\]]*\]/g, ""))) found.push(`${name}:${i + 1}`);
        });
    }
    expect(found).toEqual([]);
  });
});
