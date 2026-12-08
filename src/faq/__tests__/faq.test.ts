// The one FAQ the apps' chat and minty-www's /resources/faq both show (user, 2026-12-08). What a
// customer reads here is a promise: these rules keep the copy inside the apps' own.
import { describe, expect, it } from "vitest";

import { FAQ, FAQ_GROUPS, ROLES, type FaqBlock } from "../index";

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
