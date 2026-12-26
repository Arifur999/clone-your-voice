import { describe, expect, it } from "vitest";
import { splitText } from "./splitText";

const withoutSpaces = (text: string) => text.replace(/\s+/g, "");

describe("splitText", () => {
  it("keeps short text whole and drops surrounding space", () => {
    expect(splitText("  আমার সোনার বাংলা  ", 100)).toEqual(["আমার সোনার বাংলা"]);
  });

  it("returns nothing for blank text", () => {
    expect(splitText(" \n ", 100)).toEqual([]);
  });

  it("cuts after the Bangla full stop", () => {
    expect(splitText("আমি ভাত খাই। তুমি কি করো আজকে", 20)).toEqual(["আমি ভাত খাই।", "তুমি কি করো আজকে"]);
  });

  it("prefers a paragraph break over a later sentence end", () => {
    expect(splitText("First part here.\n\nTwo. Three four five", 24)).toEqual(["First part here.", "Two. Three four five"]);
  });

  it("does not cut inside a decimal number", () => {
    expect(splitText("The price is 3.50 taka today", 18)).toEqual(["The price is 3.50", "taka today"]);
  });

  it("falls back to a space when there is no sentence end", () => {
    expect(splitText("one two three four", 9)).toEqual(["one two", "three", "four"]);
  });

  it("never separates a letter from its vowel sign", () => {
    for (const piece of splitText("কি".repeat(20), 7)) expect(piece).toMatch(/^(কি)+$/);
  });

  it("keeps every character and respects the limit on long mixed text", () => {
    const text = "আজকে আমরা Next.js শিখবো। এটা কি সহজ? হ্যাঁ, খুব সহজ!\nচলো শুরু করি। ".repeat(200);
    const pieces = splitText(text, 2500);
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces.every((piece) => piece.length > 0 && piece.length <= 2500)).toBe(true);
    expect(withoutSpaces(pieces.join(""))).toBe(withoutSpaces(text));
  });
});
