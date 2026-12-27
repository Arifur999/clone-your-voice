import { describe, expect, it } from "vitest";
import type { EditableAudio, SpeechSetup } from "@/types/tts.types";
import { isUnchanged, planVersion, type WantedPart } from "./version";

const setup: SpeechSetup = { connectionId: "api", modelId: "s2", language: "bn", speed: 1 };
const audio: EditableAudio = {
  id: "a",
  kind: "speech",
  firstId: "a",
  setup: { ...setup, connectionName: "My API" },
  parts: [
    { voiceId: "v", voiceName: "Mine", text: "One.", bytes: 1, isMade: true },
    { voiceId: "v", voiceName: "Mine", text: "Two.", bytes: 1, isMade: true },
  ],
};
const voices = [{ id: "v", name: "Mine" }, { id: "w", name: "Hers" }];
const part = (text: string, old: number | null, extra: Partial<WantedPart> = {}): WantedPart => ({ voiceId: "v", text, old, isAgain: false, ...extra });
// "keep 0" uses the old part.
const plan = (parts: WantedPart[], wanted = setup, pieceLength = 100, from = audio) =>
  planVersion(from, wanted, parts, voices, pieceLength).map(({ text, old }) => (old === null ? `speak ${text}` : `keep ${old}`));

describe("a new version", () => {
  it("only speaks the parts that changed", () => {
    expect(plan([part("One.", 0), part("Two!", 1)])).toEqual(["keep 0", "speak Two!"]);
    expect(plan([part(" One. ", 0), part("Two.", 1, { isAgain: true }), part("Three.", null)])).toEqual(["keep 0", "speak Two.", "speak Three."]);
  });

  it("can leave parts out and change their order", () => {
    expect(plan([part("Two.", 1), part("One.", 0)])).toEqual(["keep 1", "keep 0"]);
    expect(plan([part("Two.", 1)])).toEqual(["keep 1"]);
  });

  it("speaks everything again when it would sound different", () => {
    for (const change of [{ connectionId: "other" }, { modelId: "s3" }, { language: "en" as const }, { speed: 1.1 }]) {
      expect(plan([part("One.", 0), part("Two.", 1)], { ...setup, ...change })).toEqual(["speak One.", "speak Two."]);
    }
    expect(plan([part("One.", 0, { voiceId: "w" }), part("Two.", 1)])).toEqual(["speak One.", "keep 1"]);
  });

  it("cuts a part that became too long", () => {
    expect(plan([part("Aaaa bbbb. Cccc dddd.", 0)], setup, 12)).toEqual(["speak Aaaa bbbb.", "speak Cccc dddd."]);
  });

  it("speaks what is not in the old audio, because the work stopped before it", () => {
    const stopped = { ...audio, parts: audio.parts.map((item, index) => ({ ...item, isMade: index === 0 })) };
    expect(plan([part("One.", 0), part("Two.", 1)], setup, 100, stopped)).toEqual(["keep 0", "speak Two."]);
  });

  it("keeps old audio of which the language and the speed are not known, whatever is chosen", () => {
    const old = { ...audio, setup: { ...audio.setup, language: null, speed: null } };
    expect(plan([part("One.", 0), part("Two!", 1)], { ...setup, language: "en", speed: 1.2 }, 100, old)).toEqual(["keep 0", "speak Two!"]);
    expect(plan([part("One.", 0)], { ...setup, modelId: "s3" }, 100, old)).toEqual(["speak One."]);
  });

  it("does not believe in parts that are not there", () => {
    expect(isUnchanged(audio, setup, part("One.", 7))).toBe(false);
    expect(plan([part("One.", 7)])).toEqual(["speak One."]);
    expect(plan([part("New", null, { voiceId: "gone" })])).toEqual([]);
  });
});
