import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Connection } from "@/types/tts.types";
import { translateLines } from "./dubbing.services";
import { ProviderError } from "./providers/http";

const translate = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ getEnv: () => ({ DATA_DIR: "" }) }));
vi.mock("./providers", async () => ({ ProviderError: (await import("./providers/http")).ProviderError, providerMethod: () => translate }));

const answer = JSON.stringify({ translations: ["হ্যালো"] });
const refusal = (status: number) => new ProviderError({ key: "{api} took too long to answer.", values: { api: "Google" } }, status);
const run = async () => {
  const result = translateLines({ translator: { name: "Google" } as Connection, texts: ["Hello"], from: "en", to: "bn" }).catch((error: unknown) => error);
  await vi.runAllTimersAsync();
  return result;
};

beforeEach(() => {
  translate.mockReset();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

it("tries again when the API is overloaded or asked too fast", async () => {
  translate.mockRejectedValueOnce(refusal(503)).mockRejectedValueOnce(refusal(429)).mockResolvedValue(answer);
  expect(await run()).toEqual(["হ্যালো"]);
  expect(translate).toHaveBeenCalledTimes(3);
});

it("gives up after a few tries", async () => {
  translate.mockRejectedValue(refusal(503));
  expect(await run()).toBeInstanceOf(ProviderError);
  expect(translate).toHaveBeenCalledTimes(4);
});

it("does not repeat a request that is wrong", async () => {
  translate.mockRejectedValue(refusal(400));
  expect(await run()).toBeInstanceOf(ProviderError);
  expect(translate).toHaveBeenCalledTimes(1);
});
