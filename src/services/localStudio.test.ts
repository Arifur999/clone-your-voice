import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { RunningStudio } from "@/lib/local/studio";
import type { User } from "@/types/user.types";
import { listPublicConnections } from "./connections.services";
import { downloadModel, readStudio, startUsingModel } from "./localStudio.services";

const env = vi.hoisted(() => ({ APP_PASSWORD: "owner-password", SESSION_SECRET: "s".repeat(32), DATA_DIR: "", USERS_MAY_USE_LOCAL_APIS: false }));
vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ getEnv: () => env }));

const OWNER: User = { id: "owner", name: "admin", isOwner: true };
const GUEST: User = { id: "3f0f6f0e-0000-4000-8000-000000000001", name: "guest", isOwner: false };

let answers: Record<string, unknown>;
let requests: string[];

beforeEach(async () => {
  env.DATA_DIR = await mkdtemp(path.join(tmpdir(), "voice-tts-test-"));
  requests = [];
  answers = {
    "/profiles": [],
    "/engines/tts": {
      backends: [
        { id: "omnivoice", available: true },
        { id: "omnivoice-gguf", available: true },
        { id: "voxcpm2", available: false, one_click_install: true },
        { id: "kittentts", available: false, reason: "not installed" },
        { id: "qwen3-tts", available: false, routing_status: "unavailable", routing_reason: "Needs NVIDIA" },
      ],
    },
    "/engines/omnivoice-gguf/quants": { options: [{ selected: true, installed: true }], download: { state: "idle" } },
    "/engines/sidecar/voxcpm2/install/status": { job: { state: "running", weights_progress: { pct: 0.42 } } },
    "/models": { models: [{ repo_id: "k2-fsa/OmniVoice", role: "TTS", engines: ["omnivoice"], installed: false }] },
    "/models/install/status": { jobs: [{ repo_id: "k2-fsa/OmniVoice", state: "downloading", bytes_done: 1, total_bytes: 4 }] },
    "/engines/select": {},
    "/models/install": {},
  };
  vi.stubGlobal("fetch", async (url: string, { method = "GET" }: RequestInit) => {
    const { pathname } = new URL(url);
    requests.push(`${method} ${pathname}`);
    return pathname in answers ? Response.json(answers[pathname]) : Response.json({ detail: "Not Found" }, { status: 404 });
  });
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await rm(env.DATA_DIR, { recursive: true, force: true });
});

it("tells how far each model is", async () => {
  const { models, canListen } = (await readStudio(OWNER)) as RunningStudio;
  expect(models["omnivoice-gguf"]).toEqual({ step: "ready" });
  expect(models["omnivoice"]).toEqual({ step: "downloading", percent: 25 });
  expect(models["voxcpm2"]).toEqual({ step: "downloading", percent: 42 });
  expect(models["kittentts"]?.step).toBe("blocked");
  expect(models["qwen3-tts"]).toMatchObject({ step: "blocked", reason: { values: { reason: "Needs NVIDIA" } } });
  expect(canListen).toBe(false);
});

it("says so when VoiceStudio is not open", async () => {
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("fetch failed");
  });
  expect(await readStudio(OWNER)).toMatchObject({ isRunning: false, reason: { key: expect.stringContaining("is not running") } });
});

it("downloads the weights that belong to the model", async () => {
  await downloadModel(OWNER, "omnivoice");
  expect(requests.at(-1)).toBe("POST /models/install");
});

it("adds the chosen model to the app without a key, the last chosen one first", async () => {
  await startUsingModel(OWNER, "voxcpm2");
  await startUsingModel(OWNER, "omnivoice-gguf");
  const connections = await listPublicConnections(OWNER);
  expect(connections).toHaveLength(1);
  expect(connections[0]).toMatchObject({ provider: "voicestudio", hasKey: false, models: ["omnivoice-gguf", "voxcpm2"] });
});

it("keeps other users away from the owner's computer", async () => {
  // They get the computer that they linked themselves, and these have none.
  for (const work of [readStudio(GUEST), downloadModel(GUEST, "omnivoice"), startUsingModel(GUEST, "omnivoice")]) {
    await expect(work).rejects.toThrow("No computer is linked");
  }
  expect(requests).toEqual([]);
});
