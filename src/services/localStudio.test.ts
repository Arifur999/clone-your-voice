import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RunningStudio } from "@/lib/local/studio";
import type { User } from "@/types/user.types";
import { listPublicConnections } from "./connections.services";
import { cancelModel, deleteModel, deleteWeights, downloadModel, downloadWeights, readStudio, startUsingModel } from "./localStudio.services";

const env = vi.hoisted(() => ({ APP_PASSWORD: "owner-password", SESSION_SECRET: "s".repeat(32), DATA_DIR: "", USERS_MAY_USE_LOCAL_APIS: false }));
vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ getEnv: () => env }));

const OWNER: User = { id: "owner", name: "admin", isOwner: true };
const GUEST: User = { id: "3f0f6f0e-0000-4000-8000-000000000001", name: "guest", isOwner: false };

const GGUF_TERMS = "/models/licenses/details/Serveurperso/OmniVoice-GGUF";
const termsOf = (category: string, changes = {}) => ({ license: "CC-BY-NC-4.0", category, required: true, accepted: false, fingerprint: `v2:${category}`, ...changes });

let answers: Record<string, unknown>;
let refusals: Record<string, number>;
let requests: string[];
let bodies: unknown[];

beforeEach(async () => {
  env.DATA_DIR = await mkdtemp(path.join(tmpdir(), "voice-tts-test-"));
  requests = [];
  bodies = [];
  refusals = {};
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
    "/models/licenses/accept": {},
  };
  vi.stubGlobal("fetch", async (url: string, { method = "GET", body }: RequestInit) => {
    const { pathname } = new URL(url);
    requests.push(`${method} ${pathname}`);
    if (typeof body === "string") bodies.push(JSON.parse(body));
    if (refusals[pathname]) return Response.json({ detail: { code: "refused" } }, { status: refusals[pathname] });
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
  expect(models["omnivoice"]).toEqual({ step: "downloading", percent: 25, canCancel: true });
  expect(models["voxcpm2"]).toEqual({ step: "downloading", percent: 42 });
  expect(models["kittentts"]?.step).toBe("blocked");
  expect(models["qwen3-tts"]).toMatchObject({ step: "blocked", reason: { values: { reason: "Needs NVIDIA" } } });
  expect(canListen).toBe(false);
});

describe("terms", () => {
  it("shows the ones that nobody agreed to yet, and only those", async () => {
    answers[GGUF_TERMS] = { info: { credit: "Han Zhu", source_url: "https://huggingface.co/x" }, acceptance: termsOf("noncommercial") };
    answers["/models/licenses/details/IndexTeam/IndexTTS-2.5"] = { info: { source_url: "javascript:alert(1)" }, acceptance: termsOf("unknown", { license: null }) };
    answers["/models/licenses/details/Supertone/supertonic-3"] = { info: {}, acceptance: termsOf("conditions", { accepted: true }) };
    const { terms } = (await readStudio(OWNER)) as RunningStudio;
    expect(terms).toEqual({
      "omnivoice-gguf": { fingerprint: "v2:noncommercial", kind: "noncommercial", license: "CC-BY-NC-4.0", maker: "Han Zhu", url: "https://huggingface.co/x" },
      // Not for commercial use, says the app's own list. And its address is none to click on.
      indextts2: { fingerprint: "v2:unknown", kind: "noncommercial", license: "-", maker: null, url: null },
    });
  });

  it("reads them from the list of models when they are in it", async () => {
    const [omnivoice] = (answers["/models"] as { models: object[] }).models;
    answers["/models"] = { models: [{ ...omnivoice, license_info: { credit: "Han Zhu" }, license_acceptance: termsOf("noncommercial") }] };
    const { terms } = (await readStudio(OWNER)) as RunningStudio;
    expect(Object.keys(terms)).toEqual(["omnivoice"]);
  });

  it("asks for nothing when VoiceStudio is too old to know about terms", async () => {
    expect(await readStudio(OWNER)).toMatchObject({ isRunning: true, terms: {} });
  });

  it("offers a model that only waits for its terms", async () => {
    (answers["/engines/tts"] as { backends: object[] }).backends.push({ id: "supertonic3", available: false, one_click_install: true, reason: "license not accepted" });
    answers["/engines/sidecar/supertonic3/install/status"] = { installed: true, job: null };
    expect(((await readStudio(OWNER)) as RunningStudio).models["supertonic3"]).toMatchObject({ step: "blocked", reason: { values: { reason: "license not accepted" } } });

    answers["/models/licenses/details/Supertone/supertonic-3"] = { info: {}, acceptance: termsOf("conditions") };
    const { models, terms } = (await readStudio(OWNER)) as RunningStudio;
    expect(models["supertonic3"]).toEqual({ step: "ready" });
    expect(terms["supertonic3"]?.kind).toBe("conditions");
  });

  it("sends the agreement to exactly what was shown, before anything else", async () => {
    await startUsingModel(OWNER, "omnivoice-gguf", "v2:shown");
    expect(requests.slice(0, 2)).toEqual(["POST /models/licenses/accept", "POST /engines/select"]);
    expect(bodies[0]).toEqual({ repo_id: "Serveurperso/OmniVoice-GGUF", fingerprint: "v2:shown", accepted: true });

    requests = [];
    await downloadModel(OWNER, "omnivoice", "v2:shown");
    expect(requests.filter((request) => request.startsWith("POST"))).toEqual(["POST /models/licenses/accept", "POST /models/install"]);
    expect(bodies.at(-2)).toMatchObject({ repo_id: "k2-fsa/OmniVoice" });
  });

  it("never agrees by itself", async () => {
    await downloadModel(OWNER, "omnivoice");
    await startUsingModel(OWNER, "omnivoice-gguf");
    expect(requests).not.toContain("POST /models/licenses/accept");
  });

  it("does not download when the terms have changed since", async () => {
    refusals["/models/licenses/accept"] = 409;
    await expect(downloadModel(OWNER, "omnivoice", "v2:old")).rejects.toThrow("These terms have changed");
    expect(requests).not.toContain("POST /models/install");
  });
});

describe("models that need more than one download", () => {
  const breeze = { repo_id: "audio-cpp/audio.cpp-gguf", role: "TTS", engines: ["audiocpp"], installed: false };
  const setup = (state: string, installed = false) => (answers["/engines/audiocpp/runtime/install/status"] = { supported: true, installed, job: { state, error: "no space" } });
  const readBreeze = async () => ((await readStudio(OWNER)) as RunningStudio).models["audiocpp"];

  beforeEach(() => {
    (answers["/engines/tts"] as { backends: object[] }).backends.push({ id: "audiocpp", available: false, reason: "a file is missing" });
    answers["/models"] = { models: [breeze] };
    answers["/models/install/status"] = { jobs: [] };
    answers["/engines/audiocpp/runtime/install"] = {};
  });

  it("shows the program and the weights as one download", async () => {
    setup("idle");
    expect(await readBreeze()).toEqual({ step: "download" });
    setup("running");
    expect(await readBreeze()).toEqual({ step: "downloading", percent: null });
    setup("error");
    expect(await readBreeze()).toMatchObject({ step: "failed", reason: { values: { reason: "no space" } } });
    setup("done", true);
    expect(await readBreeze()).toEqual({ step: "download" });
  });

  it("starts both, and only what is missing", async () => {
    setup("idle");
    await downloadModel(OWNER, "audiocpp");
    expect(requests.filter((request) => request.startsWith("POST"))).toEqual(["POST /engines/audiocpp/runtime/install", "POST /models/install"]);

    requests = [];
    answers["/models"] = { models: [{ ...breeze, installed: true }] };
    await downloadModel(OWNER, "audiocpp");
    expect(requests.filter((request) => request.startsWith("POST"))).toEqual(["POST /engines/audiocpp/runtime/install"]);
  });

  it("leaves it to the user when this computer cannot have the program", async () => {
    answers["/engines/audiocpp/runtime/install/status"] = { supported: false, installed: false, job: { state: "idle" } };
    expect(await readBreeze()).toMatchObject({ step: "blocked", files: { step: "download" } });
  });
});

describe("the rest of VoiceStudio's list", () => {
  const parakeet = { repo_id: "nvidia/parakeet", label: "Parakeet", role: "ASR", engines: ["nemo-parakeet"], size_gb: 0.7, installed: true };

  it("shows what has no page of its own here, and nothing twice", async () => {
    const whisper = { repo_id: "Systran/faster-whisper-small", role: "ASR", engines: ["faster-whisper"], installed: false };
    const forMac = { repo_id: "mlx/other", role: "TTS", engines: ["omnivoice-mlx"], supported: false, installed: false };
    (answers["/models"] as { models: object[] }).models.push(parakeet, whisper, forMac);
    const { others, canListen } = (await readStudio(OWNER)) as RunningStudio;
    expect(others).toEqual([{ id: "nvidia/parakeet", name: "Parakeet", kind: "listening", sizeGb: 0.7, state: { step: "ready", canDelete: true }, terms: null }]);
    // Cloning does not know how to ask this one.
    expect(canListen).toBe(false);
  });

  it("downloads and deletes one by its name", async () => {
    answers["/models/nvidia/parakeet"] = {};
    await downloadWeights(OWNER, "nvidia/parakeet");
    await deleteWeights(OWNER, "nvidia/parakeet");
    expect(requests).toEqual(["POST /models/install", "DELETE /models/nvidia/parakeet"]);
  });

  it("only lets the owner delete what is on the owner's computer", async () => {
    env.USERS_MAY_USE_LOCAL_APIS = true;
    const guest: User = { id: "7b0d6f0e-6c0b-4c5e-9a43-0d2a3c1f7e11", name: "Rahim", isOwner: false };
    await expect(deleteWeights(guest, "nvidia/parakeet")).rejects.toThrow("Only the owner");
    await expect(deleteModel(guest, "omnivoice")).rejects.toThrow("Only the owner");
    env.USERS_MAY_USE_LOCAL_APIS = false;
    expect(requests).toEqual([]);
  });
});

describe("making room again", () => {
  it("cancels the download of the weights that belong to the model", async () => {
    answers["/models/install/cancel"] = {};
    await cancelModel(OWNER, "omnivoice");
    expect(requests.at(-1)).toBe("POST /models/install/cancel");
    expect(bodies.at(-1)).toEqual({ repo_id: "k2-fsa/OmniVoice" });
  });

  it("deletes the weights and the program of its own, and takes the model off every page", async () => {
    answers["/models"] = { models: [{ repo_id: "openbmb/VoxCPM2", role: "TTS", engines: ["voxcpm2"], installed: true }] };
    (answers["/engines/tts"] as { backends: object[] }).backends = [{ id: "voxcpm2", available: true, one_click_install: true }];
    answers["/models/openbmb/VoxCPM2"] = {};
    answers["/engines/sidecar/voxcpm2/install"] = {};
    await startUsingModel(OWNER, "voxcpm2");
    await startUsingModel(OWNER, "omnivoice-gguf");
    await deleteModel(OWNER, "voxcpm2");
    expect(requests.filter((request) => request.startsWith("DELETE"))).toEqual(["DELETE /models/openbmb/VoxCPM2", "DELETE /engines/sidecar/voxcpm2/install"]);
    expect((await listPublicConnections(OWNER))[0]?.models).toEqual(["omnivoice-gguf"]);
  });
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
  for (const work of [async () => readStudio(GUEST), async () => downloadModel(GUEST, "omnivoice"), async () => startUsingModel(GUEST, "omnivoice")]) {
    await expect(work()).rejects.toThrow("No computer is linked");
  }
  expect(requests).toEqual([]);
});
