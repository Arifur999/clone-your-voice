import { describe, expect, it } from "vitest";
import type { Generation, Voice, Workspace } from "@/types/tts.types";
import { pickStart, pickVoice } from "./pickStart";

const voice = (id: string, extra: Partial<Voice> = {}): Voice => ({ id, name: id, isMine: false, isReady: true, isSaved: false, sampleId: null, gender: null, previewUrl: null, ...extra });

describe("pickVoice", () => {
  const voices = [voice("library"), voice("training", { isMine: true, isReady: false }), voice("mine", { isMine: true })];

  it("prefers the wanted voice, then an own voice that is ready", () => {
    expect(pickVoice(voices, "library")?.id).toBe("library");
    expect(pickVoice(voices, "gone")?.id).toBe("mine");
    expect(pickVoice(voices, "training")?.id).toBe("mine");
  });

  it("prefers a saved voice over other own voices", () => {
    expect(pickVoice([...voices, voice("saved", { isMine: true, isSaved: true })], "gone")?.id).toBe("saved");
  });

  it("falls back to any ready voice, or none", () => {
    expect(pickVoice([voice("library")], "")?.id).toBe("library");
    expect(pickVoice([voice("training", { isReady: false })], "")).toBeUndefined();
  });
});

describe("pickStart", () => {
  const workspaces = ["a", "b"].map((id) => ({ connection: { id } })) as Workspace[];
  const latest = { connectionId: "b", modelId: "m", voiceId: "v" } as Generation;

  it("starts with what was used last to speak", () => {
    const soundEffect = { connectionId: "cannot-speak" } as Generation;
    expect(pickStart(workspaces, [soundEffect, latest])).toEqual({ connectionId: "b", modelId: "m", voiceId: "v" });
  });

  it("starts with the voice that was chosen on another page, and the model used with it last", () => {
    const older = { connectionId: "a", modelId: "older model", voiceId: "x" } as Generation;
    expect(pickStart(workspaces, [latest, older], { connectionId: "a", voiceId: "wanted" })).toEqual({ connectionId: "a", modelId: "older model", voiceId: "wanted" });
    expect(pickStart(workspaces, [latest], { connectionId: "gone", voiceId: "wanted" })).toEqual({ connectionId: "b", modelId: "m", voiceId: "v" });
  });

  it("starts with the first API when the last one was removed", () => {
    expect(pickStart(workspaces, [{ ...latest, connectionId: "gone" }])).toEqual({ connectionId: "a", modelId: "", voiceId: "" });
    expect(pickStart([], [])).toEqual({ connectionId: "", modelId: "", voiceId: "" });
  });
});
