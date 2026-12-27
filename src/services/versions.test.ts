import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { planVersion, type WantedPart } from "@/lib/tts/version";
import type { Connection, EditableAudio, SpeechSetup } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { generateAudio, readEditable } from "./generations.services";
import { ProviderError } from "./providers/http";
import { cutVersion, makeVersion } from "./versions.services";

const { env, synthesize } = vi.hoisted(() => ({ env: { DATA_DIR: "" }, synthesize: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ getEnv: () => env }));
vi.mock("./providers", async () => ({ ...(await import("./providers/http")), providerMethod: () => synthesize }));

const USER: User = { id: randomUUID(), name: "Rahim", isOwner: false };
const connection = { id: "api", name: "My API", provider: "fish" } as Connection;
const options = { modelId: "s2", language: "en" as const, speed: 1 };
const setup: SpeechSetup = { connectionId: "api", ...options };
const voice = { id: "v", name: "Mine" };
const NO_CREDIT = new ProviderError("This audio is no longer there. Go back and choose another.");

// Says its text in capitals. The credit is enough for so many parts.
const allow = (parts: number) => {
  synthesize.mockReset();
  for (let count = 0; count < parts; count += 1) synthesize.mockImplementationOnce(async (_: Connection, { text }: { text: string }) => Buffer.from(`${text.toUpperCase()} `));
  synthesize.mockRejectedValue(NO_CREDIT);
};
const readAudio = async (id: string) => readFile(path.join(env.DATA_DIR, "users", USER.id, "generations", `${id}.mp3`), "utf8");
const read = async (id: string) => (await readEditable(USER, id))!;
const generate = async (...texts: string[]) => generateAudio(USER, { kind: "dialogue", connection, options, tempo: 1, lines: texts.map((text) => ({ voice, text })) });
const toWanted = ({ parts }: EditableAudio): WantedPart[] => parts.map(({ text, isMade }, index) => ({ voiceId: "v", text, old: isMade ? index : null, isAgain: false }));
const change = async (audio: EditableAudio, parts: WantedPart[]) => makeVersion(USER, { audio, connection, options, tempo: 1, pieces: planVersion(audio, setup, parts, [voice], 100) });

beforeEach(async () => {
  env.DATA_DIR = await mkdtemp(path.join(tmpdir(), "voice-tts-test-"));
});
afterEach(async () => rm(env.DATA_DIR, { recursive: true, force: true }));

it("goes on where it stopped, and never pays for a part twice", async () => {
  allow(2);
  const first = await generate("one", "two", "three", "four");
  expect(first).toMatchObject({ piecesDone: 2, piecesTotal: 4, stoppedBy: expect.any(String) });

  allow(1);
  const audio = await read(first.id);
  const second = await change(audio, toWanted(audio));
  expect(synthesize.mock.calls.map(([, { text }]) => text as string)).toEqual(["three", "four"]);
  expect(second).toMatchObject({ piecesDone: 1, piecesTotal: 2 });

  allow(9);
  const further = await read(second.id);
  const third = await change(further, toWanted(further));
  expect(synthesize).toHaveBeenCalledOnce();
  expect(third.stoppedBy).toBeNull();
  expect(await readAudio(third.id)).toBe("ONE TWO THREE FOUR ");
  expect((await read(third.id)).firstId).toBe(first.id);
});

it("keeps a changed text that could not be spoken", async () => {
  allow(3);
  const { id } = await generate("one", "two", "three");
  const audio = await read(id);
  const wanted = toWanted(audio).map((part, index) => (index === 0 ? part : { ...part, text: `better ${part.text}` }));

  allow(1);
  const stopped = await read((await change(audio, wanted)).id);
  expect(await readAudio(stopped.id)).toBe("ONE BETTER TWO ");
  expect(stopped.parts.map(({ text, isMade }) => [text, isMade])).toEqual([["one", true], ["better two", true], ["better three", false]]);
  expect(await readAudio(id)).toBe("ONE TWO THREE ");
});

it("saves nothing when not even the first part could be made", async () => {
  allow(1);
  const audio = await read((await generate("one")).id);
  allow(0);
  await expect(change(audio, [{ voiceId: "v", text: "other", old: null, isAgain: false }])).rejects.toThrow(ProviderError);
});

it("leaves parts out without asking an API", async () => {
  allow(3);
  const audio = await read((await generate("one", "two", "three")).id);
  allow(0);
  const id = await cutVersion(USER, audio, setup, planVersion(audio, setup, [toWanted(audio)[0]!, toWanted(audio)[2]!], [], 100));
  expect(synthesize).not.toHaveBeenCalled();
  expect(await readAudio(id)).toBe("ONE THREE ");
  expect((await read(id)).setup).toEqual({ ...setup, connectionName: "My API" });
});
