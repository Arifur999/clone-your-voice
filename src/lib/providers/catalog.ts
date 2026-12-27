import type { AppText } from "@/lib/i18n/text";
import type { LanguageCode } from "@/lib/languages";
import { LOCAL_MODELS, VOICE_STUDIO } from "@/lib/local/models";
import type { ModelOption, PublicConnection } from "@/types/tts.types";
import { GOOGLE_CONSENT } from "./googleVoices";

export const PROVIDER_IDS = ["fish", "google", "cartesia", "fal", "voicestudio", "openai"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export type Task = "speak" | "clone" | "transcribe" | "translate" | "changeVoice" | "soundEffects";

// The tasks where the user picks the model on the screen itself.
export type ModelTask = Extract<Task, "speak" | "changeVoice" | "soundEffects">;

interface ProviderInfo {
  label: string;
  summary: AppText;
  defaultBaseUrl: string;
  keyUrl: string | null;
  // What the key must be allowed to do, when its site lets people choose that.
  keyNote?: AppText;
  tasks: readonly Task[];
  models: Partial<Record<ModelTask, ModelOption[]>>;
  // Where model ids that the user adds in API settings show up.
  addedModelsFor: ModelTask;
  // How some of those are called, when the app knows them.
  addableModels?: ModelOption[];
  needsKey: boolean;
  // True for a program on the computer that runs this app. Vercel cannot reach one.
  isOnThisComputer?: boolean;
  // Text is sent in smaller pieces than PIECE_LENGTH, for a slow API.
  pieceLength?: number;
  // True when the user has to type the models and voices, because the API cannot list them.
  isCustom: boolean;
  // The sentence a speaker has to read aloud before this API clones their voice.
  consentSentence?: Record<LanguageCode, string>;
  // What to know before cloning with it.
  cloneNote?: AppText;
  // Used until the user types another model name. Empty when they have to.
  transcribeModel: string;
  translateModel: string;
}

// Speech models are only listed when their docs name Bengali (checked December 2026). Any other
// model id can be added to a connection in the app, without a code change.
export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  fish: {
    label: "Fish Audio",
    summary: "Speaks Bangla, clones voices, turns speech into text. Has a free model with fair-use limits.",
    defaultBaseUrl: "https://api.fish.audio",
    keyUrl: "https://fish.audio/app/api-keys",
    keyNote: "The key needs these permissions: tts:write, models:read, models:write and stt:write. Without models:write it cannot clone a voice.",
    tasks: ["speak", "clone", "transcribe"],
    models: {
      speak: [
        { id: "s3-pro-free", label: "S3 Pro Free", hint: "$0, fair-use limits", hasSpeed: false },
        { id: "s3-pro", label: "S3 Pro", hint: "Paid", hasSpeed: true },
      ],
    },
    addedModelsFor: "speak",
    needsKey: true,
    isCustom: false,
    transcribeModel: "transcribe-2-pro",
    translateModel: "",
  },
  google: {
    label: "Google Gemini",
    summary:
      "Speaks Bangla, turns speech into text and translates for dubbing. Has a free tier, where Google may use your data to improve its products. Cloning needs a paid tier.",
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
    keyUrl: "https://aistudio.google.com/apikey",
    tasks: ["speak", "clone", "transcribe", "translate"],
    models: {
      speak: [
        { id: "gemini-3.8-flash-tts", label: "Gemini 3.8 Flash TTS", hint: "Best quality", hasSpeed: false },
        { id: "gemini-3.8-flash-lite-tts", label: "Gemini 3.8 Flash-Lite TTS", hint: "Cheaper", hasSpeed: false },
      ],
    },
    addedModelsFor: "speak",
    needsKey: true,
    isCustom: false,
    consentSentence: GOOGLE_CONSENT,
    cloneNote: "Google only clones voices with a paid API key. A Google AI plan alone is not enough: billing has to be on for the key in AI Studio. With a free key, use Fish Audio here. Google listens to the first 30 seconds of the sample.",
    transcribeModel: "gemini-transcribe-1",
    translateModel: "gemini-3.8-flash",
  },
  cartesia: {
    label: "Cartesia",
    summary: "Speaks Bangla and turns speech into text. Cloning needs a paid plan.",
    cloneNote: "Cartesia only clones voices on a paid plan.",
    defaultBaseUrl: "https://api.cartesia.ai",
    keyUrl: "https://play.cartesia.ai/keys",
    tasks: ["speak", "clone", "transcribe"],
    models: {
      speak: [
        { id: "sonic-3.6", label: "Sonic 3.6", hint: "Newest", hasSpeed: true },
        { id: "sonic-3.5", label: "Sonic 3.5", hasSpeed: true },
        { id: "sonic-3", label: "Sonic 3", hasSpeed: true },
      ],
    },
    addedModelsFor: "speak",
    needsKey: true,
    isCustom: false,
    transcribeModel: "ink-whisper",
    translateModel: "",
  },
  fal: {
    label: "fal.ai",
    summary: "Makes sound effects and changes voices. Paid per use, with no speech or cloning of its own.",
    defaultBaseUrl: "https://queue.fal.run",
    keyUrl: "https://fal.ai/dashboard/keys",
    tasks: ["changeVoice", "soundEffects"],
    models: {
      changeVoice: [
        { id: "resemble-ai/chatterboxhd/speech-to-speech", label: "Chatterbox HD", hint: { key: "About {price} a minute", values: { price: "$0.02" } }, hasSpeed: false },
        { id: "fal-ai/chatterbox/speech-to-speech", label: "Chatterbox", hint: { key: "About {price} a minute", values: { price: "$0.015" } }, hasSpeed: false },
      ],
      soundEffects: [
        { id: "cassetteai/sound-effects-generator", label: "CassetteAI", hint: { key: "About {price} each", values: { price: "$0.01" } }, hasSpeed: false },
        { id: "sonilo/v1.1/text-to-sound-effects", label: "Sonilo 1.1", hint: { key: "About {price} a second", values: { price: "$0.002" } }, hasSpeed: false },
        { id: "fal-ai/stable-audio-3/small/sfx/text-to-audio", label: "Stable Audio 3 SFX", hint: { key: "About {price} each", values: { price: "$0.02" } }, hasSpeed: false },
      ],
    },
    addedModelsFor: "soundEffects",
    needsKey: true,
    isCustom: false,
    transcribeModel: "",
    translateModel: "",
  },
  voicestudio: {
    label: "VoiceStudio",
    summary: "Free models on your own computer, without a key. Set it up on the page On your computer.",
    defaultBaseUrl: VOICE_STUDIO.url,
    keyUrl: null,
    tasks: ["speak", "clone", "transcribe", "translate"],
    models: { speak: [{ id: "tts-1", label: "VoiceStudio", hint: "The model chosen there", hasSpeed: false }] },
    addedModelsFor: "speak",
    addableModels: LOCAL_MODELS.map(({ id, name }) => ({ id, label: name, hasSpeed: false })),
    needsKey: false,
    isOnThisComputer: true,
    pieceLength: 600,
    isCustom: false,
    cloneNote: "This copies the voice from about the first 10 seconds of the sample, so start with clear speech.",
    transcribeModel: "whisper-1",
    translateModel: "",
  },
  openai: {
    label: "Other (OpenAI format)",
    summary: "Any API or local server with /audio/speech. You type its models and voices. No cloning from this app.",
    defaultBaseUrl: "https://api.openai.com/v1",
    keyUrl: null,
    tasks: ["speak", "transcribe", "translate"],
    models: {},
    addedModelsFor: "speak",
    needsKey: false,
    isCustom: true,
    transcribeModel: "",
    translateModel: "",
  },
};

type WithProvider = Pick<PublicConnection, "provider">;

export const canDo = ({ provider }: WithProvider, task: Task) => PROVIDERS[provider].tasks.includes(task);

// What the user typed in API settings, else the provider's own default.
export const transcribeModelOf = ({ provider, transcribeModel }: WithProvider & Pick<PublicConnection, "transcribeModel">) =>
  transcribeModel || PROVIDERS[provider].transcribeModel;
export const translateModelOf = ({ provider, translateModel }: WithProvider & Pick<PublicConnection, "translateModel">) =>
  translateModel || PROVIDERS[provider].translateModel;

export const getModels = ({ provider, models }: WithProvider & Pick<PublicConnection, "models">, task: ModelTask): ModelOption[] => {
  const { models: builtIn, addedModelsFor, addableModels = [] } = PROVIDERS[provider];
  const known = builtIn[task] ?? [];
  if (task !== addedModelsFor) return known;
  const added = models.filter((id) => !known.some((model) => model.id === id));
  // An added model is taken to be like the ones that the app knows from this provider.
  const hasSpeed = known.length === 0 || known.some((model) => model.hasSpeed);
  const named = added.map((id) => addableModels.find((model) => model.id === id) ?? { id, label: id, hasSpeed });
  // One that was picked from a list is the one to start with.
  return addableModels.length > 0 ? [...named, ...known] : [...known, ...named];
};

// "tts-1" of VoiceStudio is left out, because other APIs use that name for a model of their own.
const MODEL_NAMES = new Map(
  Object.values(PROVIDERS)
    .flatMap(({ models, addableModels }) => addableModels ?? Object.values(models).flat())
    .map(({ id, label }) => [id, label]),
);

// How a model is called, as far as the app knows.
export const modelName = (id: string) => MODEL_NAMES.get(id) ?? id;

const MODEL_TASKS: ModelTask[] = ["speak", "changeVoice", "soundEffects"];
export const getAllModels = (connection: Parameters<typeof getModels>[0]) => MODEL_TASKS.flatMap((task) => getModels(connection, task));
