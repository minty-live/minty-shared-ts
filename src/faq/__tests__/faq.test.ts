// The one FAQ the apps' chat and minty-www's /resources/faq both show (user, 2026-12-08). What a
// customer reads here is a promise: these rules keep the copy inside the apps' own.
import { describe, expect, it } from "vitest";

import { FAQ, FAQ_GROUPS, FAQ_ZH_HK, ROLES, faqIn, type FaqBlock } from "../index";

const text = (block: FaqBlock): string[] => {
  switch (block.type) {
    case "p":
    case "p-strong":
      return [block.text];
    case "ul":
      return block.items.map((item) =>
        typeof item === "string" ? item : `${item.strong} ${item.text}`,
      );
    case "ol":
      return block.items;
    case "permissions-table":
      return block.permissions.map((row) => row.name);
  }
};
const allText = FAQ.flatMap((item) => [item.question, ...item.body.flatMap(text)]);

describe("the FAQ", () => {
  it("has unique ids (minty-www deep-links ?faqId=) and every item in a known group and tab", () => {
    const ids = FAQ.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    const groups = new Set(FAQ_GROUPS.map((g) => g.id));
    for (const item of FAQ) {
      expect(groups.has(item.group), item.id).toBe(true);
      expect(["beginner", "intermediate", "accountant"], item.id).toContain(item.category);
      expect(item.question.trim(), item.id).not.toBe("");
      expect(item.body.length, item.id).toBeGreaterThan(0);
    }
  });

  it("has every group in use, with a title", () => {
    for (const group of FAQ_GROUPS) {
      expect(group.title.trim()).not.toBe("");
      expect(
        FAQ.some((item) => item.group === group.id),
        group.id,
      ).toBe(true);
    }
  });

  it("never says 'daily closing' (app copy, user 2026-11-26)", () => {
    expect(allText.filter((t) => /daily closing/i.test(t))).toEqual([]);
  });

  it("says entity, never company (owner, 2026-12-09)", () => {
    expect(allText.filter((t) => /compan(y|ies)/i.test(t))).toEqual([]);
  });

  it("writes money as a currency code, never $ or HK$", () => {
    expect(allText.filter((t) => /\$/.test(t))).toEqual([]);
  });

  it("fills every role in a permissions table", () => {
    for (const item of FAQ)
      for (const block of item.body)
        if (block.type === "permissions-table")
          for (const row of block.permissions)
            expect(Object.keys(row.roles).sort(), row.name).toEqual([...ROLES].sort());
  });
});

describe("the Chinese (zh-hk) FAQ (user, 2026-12-09)", () => {
  const zh = faqIn("zh-hk");

  it("has every English question and no other, in the same order", () => {
    expect(Object.keys(FAQ_ZH_HK).sort()).toEqual(FAQ.map((item) => item.id).sort());
    expect(zh.map((item) => item.id)).toEqual(FAQ.map((item) => item.id));
  });

  it("lines its answers up block for block with the English, the roles table's ticks equal", () => {
    FAQ.forEach((en, i) => {
      const blocks = zh[i].body;
      expect(
        blocks.map((b) => b.type),
        en.id,
      ).toEqual(en.body.map((b) => b.type));
      en.body.forEach((block, k) => {
        const other = blocks[k];
        if (block.type === "permissions-table" && other.type === "permissions-table")
          expect(
            other.permissions.map((row) => row.roles),
            en.id,
          ).toEqual(block.permissions.map((row) => row.roles));
        if ((block.type === "ul" || block.type === "ol") && other.type === block.type)
          expect(other.items.length, en.id).toBe(block.items.length);
      });
    });
  });

  it("is written in Chinese, with money and copy rules kept", () => {
    const zhText = zh.flatMap((item) => [item.question, ...item.body.flatMap(text)]);
    for (const item of zh) expect(/[一-鿿]/.test(item.question), item.id).toBe(true);
    expect(zhText.filter((t) => /\$/.test(t))).toEqual([]);
    // the English word "Entity", as the zh-hk website writes it - never 公司 (owner, 2026-12-09)
    expect(zhText.filter((t) => /公司/.test(t))).toEqual([]);
  });

  it("keeps tabs, groups and layout from the English", () => {
    FAQ.forEach((en, i) => {
      expect([zh[i].category, zh[i].group, zh[i].wide]).toEqual([en.category, en.group, en.wide]);
    });
  });
});
