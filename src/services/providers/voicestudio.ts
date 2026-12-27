import "server-only";
import type { TranslationInput } from "@/lib/dub/translation";
import type { TextKey } from "@/lib/i18n/text";
import type { LanguageCode } from "@/lib/languages";
import { localModel } from "@/lib/local/models";
import { readModelVoice, toModelVoiceId } from "@/lib/local/modelVoices";
import { transcribeModelOf } from "@/lib/providers/catalog";
import type { Connection, Gender, ProviderVoice } from "@/types/tts.types";
import { toMp3, toShortWav } from "@/services/ffmpeg.services";
import { callProvider, jsonBody, ProviderError, readAudio, TIMEOUT_MS } from "./http";
import { openaiCompatibleProvider, transcriptForm } from "./openaiCompatible";
import { TIMED_OPTIONS } from "./openaiTranscript";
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

interface Profile {
  id: string;
  name: string;
  audio_url: string | null;
}

// Some models only tell it in the name of a voice: "F1", "caramel-2-female".
const readGender = (voice: string): Gender | null => {
  const [, letter] = /(?:^|-)([fm])(?:emale|ale)?\d*$/i.exec(voice) ?? [];
  return letter ? (letter.toLowerCase() === "f" ? "female" : "male") : null;
};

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
        id: toModelVoiceId(id, voice),
        name: `${localModel(id)?.name}: ${voice}`,
        isMine: false,
        isReady: true,
        gender: readGender(voice),
        previewUrl: null,
      })),
    );
};

const voiceFields = (voiceId: string) => {
  if (voiceId.startsWith(DESCRIBED)) return { voice: "default", instruct: voiceId.slice(DESCRIBED.length), seed: SEED };
  const own = readModelVoice(voiceId);
  return own ? { model: own.modelId, voice: own.voice } : { voice: voiceId };
};

// ---- The questions, which a linked computer gets one by one (see computerSteps.services.ts)

export interface StudioRequest {
  path: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string | FormData;
}

// Each model has its own sample rate, and pieces can only be joined when they are alike, so the
// sound comes without loss and becomes an MP3 here.
export const speechRequest = ({ text, voiceId, modelId, language }: Omit<SynthesizeInput, "speed">, format: "wav" | "flac"): StudioRequest => ({
  path: "/v1/audio/speech",
  ...jsonBody({ model: modelId, input: text, language, response_format: format, ...voiceFields(voiceId) }),
});

export const toSample = async (clip: Blob) => toShortWav(Buffer.from(await clip.arrayBuffer()), SAMPLE_SECONDS);
export const sampleFile = (sample: Buffer) => new File([new Uint8Array(sample)], "sample.wav", { type: "audio/wav" });

interface Listening {
  audio: File;
  language: LanguageCode;
  // True when the app has to know when each word is said.
  isTimed: boolean;
}

export const listenRequest = ({ audio, language, isTimed }: Listening): StudioRequest => ({
  path: "/v1/audio/transcriptions",
  method: "POST",
  body: transcriptForm(transcribeModelOf({ provider: "voicestudio", transcribeModel: "" }), { audio, language }, isTimed ? TIMED_OPTIONS : {}),
});

export const profileRequest = ({ name, sample, words }: { name: string; sample: Buffer; words: string }): StudioRequest => {
  const form = new FormData();
  form.set("name", name);
  form.set("kind", "clone");
  form.set("ref_audio", sampleFile(sample));
  form.set("ref_text", words);
  return { path: "/profiles", method: "POST", body: form };
};

// A speech-to-text model that is downloaded there, from the answer of /models.
export const findListeningModel = (answer: unknown) => {
  const { models } = answer as { models: { repo_id: string; role: string; installed: boolean; engines?: string[] }[] };
  const ready = models.filter(({ role, installed, engines }) => role === "ASR" && installed && engines?.includes("faster-whisper"));
  // The distilled ones only know English.
  return (ready.find(({ repo_id }) => !repo_id.includes("distil")) ?? ready[0])?.repo_id;
};

export const chooseListeningRequest = (modelId: string): StudioRequest => ({
  path: "/engines/select",
  ...jsonBody({ family: "asr", backend_id: "faster-whisper", model_id: modelId }),
});

export const NO_LISTENING_MODEL = "Download a speech-to-text model first, on the page On your computer. Cloning needs it too, to know what the sample says." satisfies TextKey;

// Argos is the translator that comes with VoiceStudio. It is free, and works without the internet
// once the pack for a language is there.
export const translateRequest = ({ texts, from, to }: TranslationInput): StudioRequest => ({
  path: "/dub/translate",
  ...jsonBody({ segments: texts.map((text, index) => ({ id: String(index), text })), source_lang: from, target_lang: to, provider: "argos", quality: "fast" }),
});

export const languagePackRequest = ({ from, to }: Omit<TranslationInput, "texts">): StudioRequest => ({
  path: "/engines/translation/argos/packs/install",
  ...jsonBody({ source_lang: from, target_langs: [to] }),
});

// In the order of the texts. One that could not be translated is empty.
export const readTranslations = (answer: unknown, count: number): string[] => {
  const { translated } = answer as { translated: { id: string; text: string; error?: string | null }[] };
  const texts = new Map(translated.map(({ id, text, error }) => [String(id), error ? "" : text.trim()]));
  return Array.from({ length: count }, (_, index) => texts.get(String(index)) ?? "");
};

// ---- Asking them

const ask = async (connection: Connection, { path, ...request }: StudioRequest, timeoutMs?: number) => callProvider(connection, path, { ...request, timeoutMs });

const profilePath = (voiceId: string) => `/profiles/${encodeURIComponent(voiceId)}`;

const chooseListeningModel = async (connection: Connection) => {
  const response = await ask(connection, { path: "/models" }, TIMEOUT_MS.clone);
  const modelId = findListeningModel(await response.json());
  if (!modelId) throw new ProviderError(NO_LISTENING_MODEL);
  await ask(connection, chooseListeningRequest(modelId));
};

type ListenMethod = "transcribe" | "transcribeTimed";

const listen = async <M extends ListenMethod>(connection: Connection, method: M, input: TranscribeInput) => {
  const openAi = { ...connection, baseUrl: `${connection.baseUrl.replace(/\/+$/, "")}/v1`, transcribeModel: transcribeModelOf(connection) };
  const listenOnce = async () => (await openaiCompatibleProvider[method]!(openAi, input)) as Awaited<ReturnType<NonNullable<SpeechProvider[M]>>>;
  try {
    return await listenOnce();
  } catch (error) {
    if (!(error instanceof ProviderError) || error.httpStatus !== 409) throw error;
    // The model that is chosen there is not downloaded, but another one may be.
    await chooseListeningModel(connection);
    return listenOnce();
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
    return toMp3(await readAudio(await ask(connection, speechRequest(input, "wav"), TIMEOUT_MS.local)));
  },

  async readSample(connection, voiceId) {
    return toMp3(await readAudio(await callProvider(connection, `${profilePath(voiceId)}/audio`)));
  },

  async cloneVoice(connection, { name, language, clip }) {
    const sample = await toSample(clip);
    const words = await listen(connection, "transcribe", { audio: sampleFile(sample), language });
    if (!words.trim()) throw new ProviderError("No speech was found in that audio");
    const response = await ask(connection, profileRequest({ name, sample, words }), TIMEOUT_MS.clone);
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

  async translate(connection, input) {
    // The first translation after a start has to load a lot.
    const translateOnce = async () => ask(connection, translateRequest(input), TIMEOUT_MS.clone);
    const answer = await translateOnce().catch(async (error: unknown) => {
      if (!(error instanceof ProviderError) || error.httpStatus !== 409) throw error;
      await ask(connection, languagePackRequest(input), TIMEOUT_MS.local);
      return translateOnce();
    });
    return JSON.stringify({ translations: readTranslations(await answer.json(), input.texts.length) });
  },
};
