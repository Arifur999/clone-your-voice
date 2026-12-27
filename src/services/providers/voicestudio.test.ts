import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Connection } from "@/types/tts.types";
import { voicestudioProvider } from "./voicestudio";

vi.mock("server-only", () => ({}));
vi.mock("@/services/ffmpeg.services", () => ({ toMp3: async (audio: Buffer) => audio, toShortWav: async (audio: Buffer) => audio }));

const connection: Connection = {
  id: "id",
  name: "VoiceStudio",
  provider: "voicestudio",
  baseUrl: "http://127.0.0.1:3900",
  apiKey: "",
  models: ["omnivoice-gguf"],
  voices: [],
  transcribeModel: "",
  translateModel: "",
  isLocalAllowed: true,
};
const clip = new File(["sound"], "clip.wav");
const TURBO = { repo_id: "turbo", role: "ASR", installed: true, engines: ["faster-whisper"] };

// The answer for each path, in turn. The last one stays.
let answers: Record<string, Response[]>;
let requests: { path: string; body: BodyInit | null | undefined }[];

beforeEach(() => {
  answers = {
    "/v1/audio/transcriptions": [Response.json({ text: "যা বলা হয়েছে" })],
    "/profiles": [Response.json({ id: "p1" })],
    "/engines/select": [Response.json({})],
    "/v1/audio/speech": [new Response("sound")],
  };
  requests = [];
  vi.stubGlobal("fetch", async (url: string, { body }: RequestInit) => {
    const { pathname } = new URL(url);
    requests.push({ path: pathname, body });
    const [first, ...others] = answers[pathname] ?? [];
    if (others.length > 0) answers[pathname] = others;
    return first ?? Response.json({ detail: "Not Found" }, { status: 404 });
  });
});
afterEach(() => vi.unstubAllGlobals());

it("translates, and gets the language pack when it is missing", async () => {
  const missing = Response.json({ error: "Install the language pack", code: "argos_pack_missing" }, { status: 409 });
  // In another order, and with a line that did not work.
  const translated = [{ id: "1", text: "দুই" }, { id: "0", text: " এক " }, { id: "2", text: "three", error: "broken" }];
  answers["/dub/translate"] = [missing, Response.json({ translated })];
  answers["/engines/translation/argos/packs/install"] = [Response.json({ pairs: [] })];
  const answer = await voicestudioProvider.translate!(connection, { texts: ["one", "two", "three"], from: "en", to: "bn" });
  expect(JSON.parse(answer)).toEqual({ translations: ["এক", "দুই", ""] });

  expect(requests.map(({ path }) => path)).toEqual(["/dub/translate", "/engines/translation/argos/packs/install", "/dub/translate"]);
  expect(JSON.parse(requests[0]!.body as string)).toMatchObject({ provider: "argos", source_lang: "en", target_lang: "bn", segments: [{ id: "0", text: "one" }, {}, {}] });
  expect(JSON.parse(requests[1]!.body as string)).toEqual({ source_lang: "en", target_langs: ["bn"] });
});

const clone = () => voicestudioProvider.cloneVoice!(connection, { name: "Me", language: "bn", clip });
const noModel = () => Response.json({ detail: { error: "asr_model_missing", message: "none" } }, { status: 409 });

it("sends what the sample says together with the sample", async () => {
  expect(await clone()).toEqual({ id: "p1", isReady: true });
  const form = requests.at(-1)?.body as FormData;
  expect(form.get("ref_text")).toBe("যা বলা হয়েছে");
  expect(form.get("kind")).toBe("clone");
});

it("chooses the downloaded speech-to-text model when VoiceStudio looks for another one", async () => {
  answers["/v1/audio/transcriptions"] = [noModel(), Response.json({ text: "words" })];
  answers["/models"] = [Response.json({ models: [{ ...TURBO, repo_id: "large", installed: false }, TURBO] })];
  await clone();
  const chosen = requests.find(({ path }) => path === "/engines/select");
  expect(JSON.parse(chosen?.body as string)).toMatchObject({ family: "asr", model_id: "turbo" });
});

it("says what to download when there is no speech-to-text model, and does not save a voice", async () => {
  answers["/v1/audio/transcriptions"] = [noModel()];
  answers["/models"] = [Response.json({ models: [{ ...TURBO, installed: false }] })];
  await expect(clone()).rejects.toThrow("Download a speech-to-text model first");
  expect(requests.some(({ path }) => path === "/profiles")).toBe(false);
});

it.each([
  ["a cloned voice", "p1", { model: "omnivoice-gguf", voice: "p1" }],
  ["a described voice", "described:female, elderly", { model: "omnivoice-gguf", voice: "default", instruct: "female, elderly" }],
  ["a voice of one model", "supertonic3/F1", { model: "supertonic3", voice: "F1" }],
])("speaks with %s", async (_, voiceId, expected) => {
  await voicestudioProvider.synthesize!(connection, { text: "hi", voiceId, modelId: "omnivoice-gguf", language: "bn", speed: 1 });
  expect(JSON.parse(requests[0]?.body as string)).toMatchObject(expected);
});

it("shows VoiceStudio's own words when it fails", async () => {
  answers["/v1/audio/speech"] = [Response.json({ detail: "CUDA out of memory" }, { status: 500 })];
  await expect(voicestudioProvider.synthesize!(connection, { text: "hi", voiceId: "p1", modelId: "tts-1", language: "bn", speed: 1 })).rejects.toThrow("CUDA out of memory");
});
