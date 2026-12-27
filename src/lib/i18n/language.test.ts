import { expect, test } from "vitest";
import { formatDate } from "./language";

const EVENING = "2026-12-27T12:54:00Z";

test("writes a date in English", () => {
  expect(formatDate(EVENING, "en")).toBe("27 Dec 2026, 18:54");
});

test("writes a date in Bangla, without English words", () => {
  const text = formatDate(EVENING, "bn");
  expect(text).toContain("ডিসেম্বর");
  expect(text).toContain("6:54");
  expect(text).not.toMatch(/[a-z]/i);
});
