import { describe, expect, it } from "vitest";
import type { TimedText } from "@/types/tts.types";
import { planTimeline } from "./planTimeline";
import { toDubLines } from "./toDubLines";
import { parseTranslations, translationPrompt } from "./translation";

const word = (text: string, start: number, end: number): TimedText => ({ text, start, end, speaker: "" });

describe("toDubLines", () => {
  it("splits turns into sentences and times them from words without punctuation", () => {
    const lines = toDubLines({
      turns: [
        { speaker: "speaker:3", text: "কেমন আছো? আমি ভালো আছি।", start: 1, end: 5 },
        { speaker: "speaker:0", text: "Good.", start: 6, end: 7 },
      ],
      words: [word("কেমন", 1, 1.5), word("আছো", 1.5, 2), word("আমি", 3, 3.4), word("ভালো", 3.4, 4), word("আছি", 4, 5), word("Good", 6, 7)],
    });
    expect(lines).toEqual([
      { speaker: 1, text: "কেমন আছো?", start: 1, end: 2, translation: "" },
      { speaker: 1, text: "আমি ভালো আছি।", start: 3, end: 5, translation: "" },
      { speaker: 2, text: "Good.", start: 6, end: 7, translation: "" },
    ]);
  });

  it("does not split numbers, or leave marks as a line of their own", () => {
    const [line, second, ...rest] = toDubLines({ turns: [{ speaker: "", text: 'It costs 3.5 dollars. Really?!"', start: 0, end: 4 }], words: [] });
    expect([line?.text, second?.text, rest.length]).toEqual(["It costs 3.5 dollars.", 'Really?!"', 0]);
  });

  it("spreads sentences evenly when there are no word times", () => {
    const lines = toDubLines({ turns: [{ speaker: "", text: "Aaaa. Bbbb.", start: 10, end: 20 }], words: [] });
    expect(lines.map(({ start, end }) => [start, end])).toEqual([[10, 15], [15, 20]]);
  });

  it("returns nothing for silence", () => {
    expect(toDubLines({ turns: [], words: [] })).toEqual([]);
  });
});

describe("planTimeline", () => {
  it("keeps lines that fit where they were", () => {
    expect(planTimeline([{ start: 1, seconds: 2 }, { start: 5, seconds: 9 }])).toEqual([{ start: 1, tempo: 1 }, { start: 5, tempo: 1 }]);
  });

  it("speeds a long line up just enough", () => {
    const [first, second] = planTimeline([{ start: 0, seconds: 2.4 }, { start: 2.05, seconds: 1 }]);
    expect(first?.tempo).toBeCloseTo(1.2);
    expect(second?.start).toBeCloseTo(2.05);
  });

  it("never overlaps, even when lines are far too long", () => {
    const clips = [{ start: 0, seconds: 10 }, { start: 1, seconds: 10 }, { start: 1, seconds: 1 }];
    const placed = planTimeline(clips);
    placed.forEach(({ start, tempo }, i) => {
      expect(tempo).toBeLessThanOrEqual(1.35);
      const next = placed[i + 1];
      if (next) expect(next.start).toBeGreaterThanOrEqual(start + (clips[i]?.seconds ?? 0) / tempo);
    });
  });
});

describe("parseTranslations", () => {
  it("reads plain JSON and JSON inside a code fence", () => {
    expect(parseTranslations('{"translations":[" a ","b"]}', 2)).toEqual(["a", "b"]);
    expect(parseTranslations('Sure!\n```json\n{"translations":["a"]}\n```', 1)).toEqual(["a"]);
  });

  it("refuses a wrong number of lines or another shape", () => {
    expect(parseTranslations('{"translations":["a"]}', 2)).toBeNull();
    expect(parseTranslations('{"lines":["a"]}', 1)).toBeNull();
    expect(parseTranslations("I cannot do that", 1)).toBeNull();
  });

  it("asks for the right languages and count", () => {
    expect(translationPrompt({ texts: ["a", "b"], from: "en", to: "bn" })).toMatch(/from English to Bangla[\s\S]*exactly 2 strings/);
  });
});
