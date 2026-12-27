import { expect, it } from "vitest";
import { guessLanguage } from "./guessLanguage";

it("tells a language by its letters", () => {
  expect(["আমি ভালো আছি।", "এটা একটা AI ভয়েস", "मैं ठीक हूँ।", "میں ٹھیک ہوں", "أنا بخير", "I am fine", "123"].map(guessLanguage)).toEqual(["bn", "bn", "hi", "ur", "ar", "en", "bn"]);
});
