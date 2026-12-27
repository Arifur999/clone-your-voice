import "server-only";
import { transcribeModelOf } from "@/lib/providers/catalog";
import { localModel } from "@/lib/local/models";
import type { Connection, Gender, ProviderVoice } from "@/types/tts.types";
import { toMp3, toShortWav } from "@/services/ffmpeg.services";
import { callProvider, jsonBody, ProviderError, readAudio, TIMEOUT_MS } from "./http";
import { openaiCompatibleProvider } from "./openaiCompatible";
import type { SpeechProvider, SynthesizeInput, TranscribeInput } from "./provider.types";

// VoiceStudio, a free app that runs voice models on this computer and answers on localhost:
// https://github.com/debpalash/VoiceStudio/blob/main/docs/openai-api.md
// It needs no key when it is asked from the same computer.

// What the models copy a voice from. More makes them slower and not better.
const SAMPLE_SECONDS = { least: 6, most: 11 };
// Keeps a described voice the same from one part of a long text to the next.
const SEED = 42;

// Voices made from a description, for somebody who has not cloned one yet.
const DESCRIBED = "described:";
const DESCRIBED_VOICES: { name: string; description: string; gender: Gender }[] = [
  { name: "তরুণী (young woman)", description: "female, young adult, moderate pitch", gender: "female" },
  { name: "মধ্যবয়সী নারী (middle-aged woman)", description: "female, middle-aged, low pitch", gender: "female" },
  { name: "বয়স্ক নারী (old woman)", description: "female, elderly, moderate pitch", gender: "female" },
  { name: "মেয়ে শিশু (girl)", description: "female, child, high pitch", gender: "female" },
  { name: "তরুণ (young man)", description: "male, young adult, moderate pitch", gender: "male" },
  { name: "মধ্যবয়সী পুরুষ (middle-aged man)", description: "male, middle-aged, low pitch", gender: "male" },
  { name: "বয়স্ক পুরুষ (old man)", description: "male, elderly, low pitch", gender: "male" },
  { name: "ছেলে শিশু (boy)", description: "male, child, high pitch", gender: "male" },
];
export const DESCRIBED_PROVIDER_VOICES: ProviderVoice[] = DESCRIBED_VOICES.map(({ name, description, gender }) => ({
  id: `${DESCRIBED}${description}`,
  name,
  isMine: false,
  isReady: true,
  gender,
  previewUrl: null,
}));

// A voice that belongs to one model has the id "<model>/<voice>".
const SEPARATOR = "/";

interface Profile {
  id: string;
  name: string;
  audio_url: string | null;
}

const loadModelVoices = async (connection: Connection): Promise<ProviderVoice[]> => {
  // The list of models takes VoiceStudio a while, so it is only read when one of them has voices.
  const withVoices = connection.models.filter((id) => localModel(id)?.clones === false);
  if (withVoices.length === 0) return [];
  const response = await callProvider(connection, "/engines/tts", { timeoutMs: TIMEOUT_MS.clone });
  const { backends } = (await response.json()) as { backends: { id: string; preset_voices?: string[] }[] };
  return backends
    .filter(({ id }) => withVoices.includes(id))
    .flatMap(({ id, preset_voices = [] }) =>
      preset_voices.map((voice) => ({
        id: `${id}${SEPARATOR}${voice}`,
        name: `${localModel(id)?.name}: ${voice}`,
        isMine: false,
        isReady: true,
        gender: null,
        previewUrl: null,
      })),
    );
};

const voiceFields = (voiceId: string) => {
  if (voiceId.startsWith(DESCRIBED)) return { voice: "default", instruct: voiceId.slice(DESCRIBED.length), seed: SEED };
  const [model, voice] = voiceId.split(SEPARATOR);
  return voice ? { model, voice } : { voice: voiceId };
};

// Each model has its own sample rate, and pieces can only be joined when they are alike, so the
// sound comes without loss and becomes an MP3 here.
export const speechRequest = ({ text, voiceId, modelId, language }: Omit<SynthesizeInput, "speed">, format: "wav" | "flac") => ({
  path: "/v1/audio/speech",
  body: { model: modelId, input: text, language, response_format: format, ...voiceFields(voiceId) },
});

const profilePath = (voiceId: string) => `/profiles/${encodeURIComponent(voiceId)}`;

const chooseListeningModel = async (connection: Connection) => {
  const response = await callProvider(connection, "/models", { timeoutMs: TIMEOUT_MS.clone });
  const { models } = (await response.json()) as { models: { repo_id: string; role: string; installed: boolean; engines?: string[] }[] };
  const downloaded = models.find(({ role, installed, engines }) => role === "ASR" && installed && engines?.includes("faster-whisper"));
  if (!downloaded) return false;
  await callProvider(connection, "/engines/select", jsonBody({ family: "asr", backend_id: "faster-whisper", model_id: downloaded.repo_id }));
  return true;
};

type ListenMethod = "transcribe" | "transcribeTimed";

const listen = async <M extends ListenMethod>(connection: Connection, method: M, input: TranscribeInput) => {
  const openAi = { ...connection, baseUrl: `${connection.baseUrl.replace(/\/+$/, "")}/v1`, transcribeModel: transcribeModelOf(connection) };
  const ask = async () => (await openaiCompatibleProvider[method]!(openAi, input)) as Awaited<ReturnType<NonNullable<SpeechProvider[M]>>>;
  try {
    return await ask();
  } catch (error) {
    if (!(error instanceof ProviderError) || error.httpStatus !== 409) throw error;
    // The model that is chosen there is not downloaded, but another one may be.
    if (await chooseListeningModel(connection)) return ask();
    throw new ProviderError("Download a speech-to-text model first, on the page On your computer. Cloning needs it too, to know what the sample says.");
  }
};

export const voicestudioProvider: SpeechProvider = {
  async check(connection) {
    await callProvider(connection, "/profiles");
  },

  async listVoices(connection) {
    const [profiles, modelVoices] = await Promise.all([
      callProvider(connection, "/profiles").then(async (response) => (await response.json()) as Profile[]),
      loadModelVoices(connection),
    ]);
    return [
      ...profiles.map(({ id, name, audio_url }) => ({
        id,
        name,
        isMine: true,
        isReady: true,
        gender: null,
        // The browser may be on another device, which cannot reach VoiceStudio.
        previewUrl: audio_url && `/api/voices/${connection.id}/${encodeURIComponent(id)}`,
      })),
      ...DESCRIBED_PROVIDER_VOICES,
      ...modelVoices,
    ];
  },

  async synthesize(connection, input) {
    const { path, body } = speechRequest(input, "wav");
    return toMp3(await readAudio(await callProvider(connection, path, { ...jsonBody(body), timeoutMs: TIMEOUT_MS.local })));
  },

  async readSample(connection, voiceId) {
    return toMp3(await readAudio(await callProvider(connection, `${profilePath(voiceId)}/audio`)));
  },

  async cloneVoice(connection, { name, language, clip }) {
    const sample = new File([new Uint8Array(await toShortWav(Buffer.from(await clip.arrayBuffer()), SAMPLE_SECONDS))], "sample.wav", { type: "audio/wav" });
    const words = await listen(connection, "transcribe", { audio: sample, language });
    if (!words.trim()) throw new ProviderError("No speech was found in that audio");

    const form = new FormData();
    form.set("name", name);
    form.set("kind", "clone");
    form.set("ref_audio", sample);
    form.set("ref_text", words);
    const response = await callProvider(connection, "/profiles", { method: "POST", body: form, timeoutMs: TIMEOUT_MS.clone });
    return { id: ((await response.json()) as Profile).id, isReady: true };
  },

  async deleteVoice(connection, voiceId) {
    await callProvider(connection, profilePath(voiceId), { method: "DELETE" });
  },

  async transcribe(connection, input) {
    return listen(connection, "transcribe", input);
  },

  async transcribeTimed(connection, input) {
    return listen(connection, "transcribeTimed", input);
  },
};
