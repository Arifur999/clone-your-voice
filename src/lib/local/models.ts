import type { AppText } from "@/lib/i18n/text";
import type { LanguageCode } from "@/lib/languages";

// Free voice models that run on the user's own computer, inside the free app VoiceStudio.
// Checked in December 2026 against its docs, its model list and the models' own pages.
export const VOICE_STUDIO = {
  url: "http://127.0.0.1:3900",
  site: "https://github.com/debpalash/VoiceStudio",
  download: "https://github.com/debpalash/VoiceStudio/releases/latest",
  // For the app, its Python and the first models.
  diskGb: 10,
};

export interface LocalModel {
  // VoiceStudio's name for it, and also the model id that speech is asked for with.
  id: string;
  name: string;
  summary: AppText;
  // Which of the app's languages it speaks, and how many it knows in all.
  speaks: LanguageCode[];
  languageCount: number | null;
  clones: boolean;
  downloadGb: number;
  license: string;
  isCommercialAllowed: boolean;
  // Where VoiceStudio keeps its terms, when its list of models does not say.
  termsId?: string;
  // The graphics memory it needs. Below `enough` it still works, but slowly.
  gpu: { onlyNvidia: boolean; least: number; enough: number } | null;
  // How it runs without a graphics card.
  onProcessor: "fast" | "slow" | "no";
  memoryGb: number;
  isForWindows: boolean;
}

const ALL: LanguageCode[] = ["bn", "en", "hi", "ur", "ar"];

// The best one first, for a computer that can run them all and somebody who speaks Bangla.
export const LOCAL_MODELS: LocalModel[] = [
  {
    id: "omnivoice",
    name: "OmniVoice",
    summary: "The full version. Speaks Bangla and copies a voice from a few seconds of it.",
    speaks: ALL,
    languageCount: 646,
    clones: true,
    downloadGb: 2.4,
    license: "CC BY-NC 4.0",
    isCommercialAllowed: false,
    gpu: { onlyNvidia: false, least: 6, enough: 8 },
    onProcessor: "slow",
    memoryGb: 16,
    isForWindows: true,
  },
  {
    id: "omnivoice-gguf",
    name: "OmniVoice GGUF",
    summary: "OmniVoice made smaller, for a graphics card with little memory. Speaks Bangla and clones voices.",
    speaks: ALL,
    languageCount: 646,
    clones: true,
    downloadGb: 0.9,
    license: "CC BY-NC 4.0",
    isCommercialAllowed: false,
    termsId: "Serveurperso/OmniVoice-GGUF",
    gpu: { onlyNvidia: false, least: 1, enough: 4 },
    onProcessor: "slow",
    memoryGb: 8,
    isForWindows: true,
  },
  {
    id: "voxcpm2",
    name: "VoxCPM2",
    summary: "Natural speech and cloning in 30 languages, with Hindi and Arabic.",
    speaks: ["en", "hi", "ar"],
    languageCount: 30,
    clones: true,
    downloadGb: 5,
    license: "Apache 2.0",
    isCommercialAllowed: true,
    gpu: { onlyNvidia: false, least: 6, enough: 8 },
    onProcessor: "slow",
    memoryGb: 16,
    isForWindows: true,
  },
  {
    id: "moss-tts-v15",
    name: "MOSS-TTS 1.5",
    summary: "A very large model for a strong graphics card.",
    speaks: ["en", "hi", "ar"],
    languageCount: 31,
    clones: true,
    downloadGb: 17,
    license: "Apache 2.0",
    isCommercialAllowed: true,
    gpu: { onlyNvidia: true, least: 16, enough: 16 },
    onProcessor: "no",
    memoryGb: 32,
    isForWindows: true,
  },
  {
    id: "audiocpp-drama3",
    name: "Fish Drama 3",
    summary: "The largest one here, made for acting. Only for a very strong computer.",
    speaks: ["en"],
    languageCount: null,
    clones: true,
    downloadGb: 19,
    license: "Fish Audio Community",
    isCommercialAllowed: false,
    gpu: { onlyNvidia: false, least: 8, enough: 12 },
    onProcessor: "slow",
    memoryGb: 32,
    isForWindows: true,
  },
  {
    id: "qwen3-tts",
    name: "Qwen3-TTS",
    summary: "Clear speech and cloning in 10 languages.",
    speaks: ["en"],
    languageCount: 10,
    clones: true,
    downloadGb: 4.3,
    license: "Apache 2.0",
    isCommercialAllowed: true,
    gpu: { onlyNvidia: true, least: 6, enough: 6 },
    onProcessor: "no",
    memoryGb: 16,
    isForWindows: true,
  },
  {
    id: "indextts2",
    name: "IndexTTS 2.5",
    summary: "Clones a voice and lets it sound happy, sad or angry.",
    speaks: ["en", "ar"],
    languageCount: 5,
    clones: true,
    downloadGb: 12,
    license: "Bilibili",
    isCommercialAllowed: false,
    termsId: "IndexTeam/IndexTTS-2.5",
    gpu: { onlyNvidia: true, least: 6, enough: 8 },
    onProcessor: "slow",
    memoryGb: 16,
    isForWindows: true,
  },
  {
    id: "cosyvoice",
    name: "CosyVoice 3",
    summary: "Cloning in 9 languages, mostly known for Chinese.",
    speaks: ["en"],
    languageCount: 9,
    clones: true,
    downloadGb: 5.4,
    license: "Apache 2.0",
    isCommercialAllowed: true,
    gpu: { onlyNvidia: true, least: 4, enough: 6 },
    onProcessor: "slow",
    memoryGb: 16,
    isForWindows: true,
  },
  {
    id: "audiocpp-dots",
    name: "dots.tts",
    summary: "Strong cloning in 24 languages, in a smaller version.",
    speaks: ["en"],
    languageCount: 24,
    clones: true,
    downloadGb: 3,
    license: "Apache 2.0",
    isCommercialAllowed: true,
    gpu: { onlyNvidia: false, least: 4, enough: 6 },
    onProcessor: "slow",
    memoryGb: 16,
    isForWindows: true,
  },
  {
    id: "confucius4-tts",
    name: "Confucius4-TTS",
    summary: "Cloning in 14 languages.",
    speaks: ["en"],
    languageCount: 14,
    clones: true,
    downloadGb: 5,
    license: "Apache 2.0",
    isCommercialAllowed: true,
    gpu: { onlyNvidia: true, least: 6, enough: 8 },
    onProcessor: "slow",
    memoryGb: 16,
    isForWindows: true,
  },
  {
    id: "audiocpp",
    name: "Breeze-TTS 2",
    summary: "Cloning, and voices made from a description.",
    speaks: ["en"],
    languageCount: 2,
    clones: true,
    downloadGb: 5,
    license: "Non-commercial",
    isCommercialAllowed: false,
    gpu: { onlyNvidia: false, least: 4, enough: 6 },
    onProcessor: "slow",
    memoryGb: 16,
    isForWindows: true,
  },
  {
    id: "moss-tts-nano",
    name: "MOSS-TTS Nano",
    summary: "Small and quick on any computer, with cloning in 20 languages.",
    speaks: ["en", "ar"],
    languageCount: 20,
    clones: true,
    downloadGb: 0.4,
    license: "Apache 2.0",
    isCommercialAllowed: true,
    gpu: null,
    onProcessor: "fast",
    memoryGb: 8,
    isForWindows: true,
  },
  {
    id: "pockettts",
    name: "PocketTTS",
    summary: "Quick cloning in 6 languages without a graphics card. Its makers want a free Hugging Face account first.",
    speaks: ["en"],
    languageCount: 6,
    clones: true,
    downloadGb: 0.5,
    license: "CC BY 4.0",
    isCommercialAllowed: true,
    gpu: null,
    onProcessor: "fast",
    memoryGb: 4,
    isForWindows: true,
  },
  {
    id: "supertonic3",
    name: "Supertonic 3",
    summary: "Very quick, with 7 ready voices in 31 languages.",
    speaks: ["en", "hi", "ar"],
    languageCount: 31,
    clones: false,
    downloadGb: 0.4,
    license: "OpenRAIL-M",
    isCommercialAllowed: true,
    termsId: "Supertone/supertonic-3",
    gpu: null,
    onProcessor: "fast",
    memoryGb: 4,
    isForWindows: true,
  },
  {
    id: "kittentts",
    name: "KittenTTS",
    summary: "The smallest one, with 8 ready English voices.",
    speaks: ["en"],
    languageCount: 1,
    clones: false,
    downloadGb: 0.1,
    license: "Apache 2.0",
    isCommercialAllowed: true,
    gpu: null,
    onProcessor: "fast",
    memoryGb: 4,
    isForWindows: true,
  },
  {
    id: "dots-tts",
    name: "dots.tts (full)",
    summary: "The full version of dots.tts. It does not run on Windows.",
    speaks: ["en"],
    languageCount: 24,
    clones: true,
    downloadGb: 9,
    license: "Apache 2.0",
    isCommercialAllowed: true,
    gpu: { onlyNvidia: true, least: 12, enough: 16 },
    onProcessor: "slow",
    memoryGb: 24,
    isForWindows: false,
  },
];

export const localModel = (id: string) => LOCAL_MODELS.find((model) => model.id === id);

export interface ListeningModel {
  // Its name on Hugging Face, which VoiceStudio also knows it by.
  id: string;
  name: string;
  downloadGb: number;
}

// Whisper turns speech into text. Cloning needs it too, to know what the sample says.
export const LISTENING_MODELS = {
  small: { id: "Systran/faster-whisper-small", name: "Whisper small", downloadGb: 0.5 },
  turbo: { id: "deepdml/faster-whisper-large-v3-turbo-ct2", name: "Whisper large v3 turbo", downloadGb: 1.6 },
} satisfies Record<string, ListeningModel>;
