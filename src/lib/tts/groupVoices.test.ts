import { expect, it } from "vitest";
import { readGender } from "@/lib/providers/gender";
import type { Generation, Voice, Workspace } from "@/types/tts.types";
import { groupVoices } from "./groupVoices";
import { withSamples } from "./withSamples";

const voice = (id: string, extra: Partial<Voice>): Voice => ({ id, name: id, isMine: false, isReady: true, isSaved: false, sampleId: null, gender: null, previewUrl: null, ...extra });

it("shows saved voices first, and each voice once", () => {
  const voices = [
    voice("woman", { gender: "female" }),
    voice("unknown", {}),
    voice("man", { gender: "male" }),
    voice("clone", { isMine: true, gender: "male" }),
    voice("saved", { isMine: true, isSaved: true }),
  ];
  expect(groupVoices(voices).map(({ label, voices: items }) => [label, ...items.map(({ id }) => id)])).toEqual([
    ["Saved voices", "saved"],
    ["My voices", "clone"],
    ["Male voices", "man"],
    ["Female voices", "woman"],
    ["Other voices", "unknown"],
  ]);
  expect(groupVoices([])).toEqual([]);
});

it("reads a gender the way each provider writes it", () => {
  expect(readGender(["young", "Male", "calm"])).toBe("male");
  expect(readGender(["feminine"])).toBe("female");
  expect(readGender(["neutral"])).toBeNull();
  expect(readGender([undefined])).toBeNull();
});

it("plays the last audio of a voice that has no sample of its own", () => {
  const workspaces = [{ voices: [voice("clone", {}), voice("library", { previewUrl: "sample.mp3" }), voice("unused", {})] }] as Workspace[];
  const made = (id: string, voiceId: string, kind = "speech") => ({ id, voiceId, kind }) as Generation;
  const generations = [made("1", "clone", "dub"), made("2", "clone"), made("3", "clone"), made("4", "library")];
  expect(withSamples(workspaces, generations)[0]?.voices.map(({ previewUrl }) => previewUrl)).toEqual(["/api/audio/2", "sample.mp3", null]);
});
