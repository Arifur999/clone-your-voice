import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { User } from "@/types/user.types";
import { deleteSample, getSampleKey, listSamples, readSample, saveSample } from "./samples.services";
import { markSaved, saveVoice } from "./savedVoices.services";

const env = vi.hoisted(() => ({ DATA_DIR: "" }));
vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ getEnv: () => env }));
// The sound itself is tested in ffmpeg.test.ts.
vi.mock("./ffmpeg.services", () => ({ toFlac: async (audio: Buffer) => audio, toWav: async (audio: Buffer) => audio, getSeconds: async () => 31.4 }));

const RAHIM: User = { id: randomUUID(), name: "Rahim", isOwner: false };
const KARIM: User = { id: randomUUID(), name: "Karim", isOwner: false };
const save = async (user: User, name: string) => saveSample(user, { name, clip: new File([`voice of ${name}`], "clip.wav") });

beforeEach(async () => {
  env.DATA_DIR = await mkdtemp(path.join(tmpdir(), "voice-tts-test-"));
});
afterEach(async () => rm(env.DATA_DIR, { recursive: true, force: true }));

it("keeps a voice sample until it is deleted", async () => {
  const id = await save(RAHIM, "Me");
  expect(await listSamples(RAHIM)).toEqual([{ id, name: "Me", seconds: 31 }]);
  const { name, clip } = await readSample(RAHIM, id);
  expect([name, clip.type, await clip.text()]).toEqual(["Me", "audio/wav", "voice of Me"]);

  await deleteSample(RAHIM, id);
  expect(await listSamples(RAHIM)).toEqual([]);
  await expect(readSample(RAHIM, id)).rejects.toThrow("no longer there");
  expect((await readdir(env.DATA_DIR, { recursive: true })).filter((file) => file.includes(id))).toEqual([]);
});

it("is only for the user who gave it", async () => {
  const id = await save(RAHIM, "Me");
  expect(await listSamples(KARIM)).toEqual([]);
  await expect(readSample(KARIM, id)).rejects.toThrow("no longer there");
  await deleteSample(KARIM, id);
  expect(await listSamples(RAHIM)).toHaveLength(1);
  expect(getSampleKey(RAHIM, `../../${KARIM.id}/samples/${id}`)).toBeNull();
});

it("takes a limited number", async () => {
  for (let count = 0; count < 20; count += 1) await save(RAHIM, `Voice ${count}`);
  await expect(save(RAHIM, "One too many")).rejects.toThrow("up to 20");
});

it("remembers which clone was made from it, also under a new name", async () => {
  const voice = { id: "v1", name: "clone", isMine: true, isReady: true, gender: null, previewUrl: null };
  await saveVoice(RAHIM, { provider: "fish", voiceId: "v1", name: "Me", sampleId: "s1" });
  await saveVoice(RAHIM, { provider: "fish", voiceId: "v1", name: "My calm voice" });
  expect(await markSaved(RAHIM, "fish", [voice])).toMatchObject([{ name: "My calm voice", isSaved: true, sampleId: "s1" }]);
});
