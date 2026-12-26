import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Connection, SpeechOptions, Voice } from "@/types/tts.types";
import { ProviderError } from "./providers/http";
import { speakPieces } from "./speakPieces.services";

const synthesize = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("./providers", async () => ({ ProviderError: (await import("./providers/http")).ProviderError, providerMethod: () => synthesize }));

const speak = async (...texts: string[]) =>
  speakPieces({} as Connection, {} as SpeechOptions, texts.map((text) => ({ text, voice: { id: "v" } as Voice })));
const audio = Buffer.from("mp3");
const busy = { key: "{api} is busy, or its request limit is used up. Try again in a minute.", values: { api: "Fish" } } as const;
const tooSlow = { key: "{api} took too long to answer.", values: { api: "Fish" } } as const;
const tooFast = new ProviderError(busy, 429);

beforeEach(() => {
  synthesize.mockReset();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

it("waits and goes on when a later piece is refused for being too fast", async () => {
  synthesize.mockResolvedValueOnce(audio).mockRejectedValueOnce(tooFast).mockRejectedValueOnce(tooFast).mockResolvedValue(audio);
  const result = speak("a", "b", "c");
  await vi.runAllTimersAsync();
  await expect(result).resolves.toEqual({ audio: [audio, audio, audio], stoppedBy: null });
  expect(synthesize.mock.calls.map(([, input]) => input.text)).toEqual(["a", "b", "b", "b", "c"]);
});

it("gives up waiting in the end and keeps the finished pieces", async () => {
  synthesize.mockResolvedValueOnce(audio).mockRejectedValue(tooFast);
  const result = speak("a", "b", "c");
  await vi.runAllTimersAsync();
  await expect(result).resolves.toEqual({ audio: [audio], stoppedBy: busy });
  expect(synthesize).toHaveBeenCalledTimes(6);
});

it("never repeats a request that may have been charged", async () => {
  synthesize.mockResolvedValueOnce(audio).mockRejectedValue(new ProviderError(tooSlow));
  await expect(speak("a", "b", "c")).resolves.toEqual({ audio: [audio], stoppedBy: tooSlow });
  expect(synthesize).toHaveBeenCalledTimes(2);
});

it("fails at once when the first piece is refused", async () => {
  synthesize.mockRejectedValue(tooFast);
  await expect(speak("a", "b")).rejects.toThrow("Fish is busy");
  expect(synthesize).toHaveBeenCalledTimes(1);
});
