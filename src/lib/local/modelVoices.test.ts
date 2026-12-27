import { expect, it } from "vitest";
import { canSpeakWith, readModelVoice, toModelVoiceId } from "./modelVoices";

it("knows which model a voice belongs to", () => {
  expect(readModelVoice(toModelVoiceId("kittentts", "Bella"))).toEqual({ modelId: "kittentts", voice: "Bella" });
  expect(readModelVoice("p1798374564089")).toBeNull();
  // A voice of an API, not of a model on a computer.
  expect(readModelVoice("fal-ai/some-voice")).toBeNull();
});

it("only lets a model speak with voices that it knows", () => {
  expect(canSpeakWith("kittentts", "kittentts/Bella")).toBe(true);
  expect(canSpeakWith("omnivoice-gguf", "kittentts/Bella")).toBe(false);
  expect(canSpeakWith("kittentts", "my-clone")).toBe(false);
  expect(canSpeakWith("omnivoice-gguf", "my-clone")).toBe(true);
  expect(canSpeakWith("a-model-of-an-api", "any-voice")).toBe(true);
});
