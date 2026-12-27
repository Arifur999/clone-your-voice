import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ProviderVoice } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { forgetVoice, markSaved, saveVoice } from "./savedVoices.services";

const env = vi.hoisted(() => ({ DATA_DIR: "" }));
vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ getEnv: () => env }));

const OWNER: User = { id: "owner", name: "admin", isOwner: true };
const RAHIM: User = { id: "7b0d6f0e-6c0b-4c5e-9a43-0d2a3c1f7e11", name: "Rahim", isOwner: false };
const voices = ["a", "b", "c"].map((id): ProviderVoice => ({ id, name: `clone ${id}`, isMine: true, isReady: true, gender: null, previewUrl: null }));
const list = async (user: User, provider: "fish" | "google" = "fish") =>
  (await markSaved(user, provider, voices)).map(({ name, isSaved }) => (isSaved ? `* ${name}` : name));

beforeEach(async () => {
  env.DATA_DIR = await mkdtemp(path.join(tmpdir(), "voice-tts-test-"));
});
afterEach(async () => rm(env.DATA_DIR, { recursive: true, force: true }));

it("shows saved voices first, under the name the user chose", async () => {
  await saveVoice(OWNER, { provider: "fish", voiceId: "c", name: "Rahim's voice" });
  expect(await list(OWNER)).toEqual(["* Rahim's voice", "clone a", "clone b"]);

  await saveVoice(OWNER, { provider: "fish", voiceId: "c", name: "Karim's voice" });
  expect(await list(OWNER)).toEqual(["* Karim's voice", "clone a", "clone b"]);

  await forgetVoice(OWNER, { provider: "fish", voiceId: "c" });
  expect(await list(OWNER)).toEqual(["clone a", "clone b", "clone c"]);
});

it("keeps the voices of other users and other providers apart", async () => {
  await saveVoice(RAHIM, { provider: "fish", voiceId: "a", name: "Mine" });
  expect(await list(OWNER)).toEqual(["clone a", "clone b", "clone c"]);
  expect(await list(RAHIM, "google")).toEqual(["clone a", "clone b", "clone c"]);
  expect(await list(RAHIM)).toEqual(["* Mine", "clone b", "clone c"]);
});

it("holds a limited number of voices, and can still rename one when full", async () => {
  for (let i = 0; i < 100; i += 1) await saveVoice(OWNER, { provider: "fish", voiceId: `v${i}`, name: "x" });
  await expect(saveVoice(OWNER, { provider: "fish", voiceId: "a", name: "x" })).rejects.toThrow("up to 100");
  await saveVoice(OWNER, { provider: "fish", voiceId: "v5", name: "new name" });
  // Without it, the next text would pay for cloning that sample again.
  await saveVoice(OWNER, { provider: "fish", voiceId: "a", name: "of a sample", sampleId: "s1" });
  expect((await markSaved(OWNER, "fish", voices))[0]).toMatchObject({ id: "a", isSaved: true, sampleId: "s1" });
});
