import { expect, it } from "vitest";
import { makeLinkCode, readLinkCode } from "./linkCode";

it("makes a code that is easy to type, and a new one every time", () => {
  const codes = Array.from({ length: 200 }, makeLinkCode);
  for (const code of codes) expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  expect(new Set(codes).size).toBe(200);
});

it("reads a code however it was typed", () => {
  expect(readLinkCode(" abcd 2345 ")).toBe(readLinkCode("ABCD-2345"));
});
