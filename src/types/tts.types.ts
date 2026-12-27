import type { AppText } from "@/lib/i18n/text";
import type { LanguageCode } from "@/lib/languages";
import type { ProviderId } from "@/lib/providers/catalog";
import type { ComputerView } from "./computer.types";

// One API the user added in "API settings". The key only exists on the server.
export interface Connection {
  id: string;
  name: string;
  provider: ProviderId;
  baseUrl: string;
  apiKey: string;
  // Model ids typed by the user, on top of the ones the catalog knows.
  models: string[];
  // Voice names typed by the user. Only for providers that cannot list their voices.
  voices: string[];
  transcribeModel: string;
  translateModel: string;
  // Not saved. False keeps this API away from localhost and the home network.
  isLocalAllowed: boolean;
  // Not saved. Asks a program on the user's linked computer, which this app cannot reach itself.
  relay?: (path: string, request: { method?: string; body?: BodyInit | null; timeoutMs: number }) => Promise<Response>;
}

// What the browser may see.
export type PublicConnection = Omit<Connection, "apiKey" | "isLocalAllowed" | "relay"> & { hasKey: boolean };

export interface ModelOption {
  id: string;
  label: string;
  hint?: AppText;
  // False when the API only speaks at normal speed. The app then changes the speed itself.
  hasSpeed: boolean;
}

export type Gender = "male" | "female";

// A voice as the provider knows it.
export interface ProviderVoice {
  id: string;
  name: string;
  // Cloned or made by the user, as opposed to the provider's own library.
  isMine: boolean;
  // False while the provider is still preparing a new clone.
  isReady: boolean;
  // Null when the provider does not say.
  gender: Gender | null;
  previewUrl: string | null;
}

export interface Voice extends ProviderVoice {
  // Kept by the user, under a name of their own.
  isSaved: boolean;
}

// A new clone, and the connection it was made with.
export interface ClonedVoice {
  id: string;
  name: string;
  isReady: boolean;
  connectionId: string;
}

// A connection with everything a screen needs to offer it.
export interface Workspace {
  connection: PublicConnection;
  models: ModelOption[];
  voices: Voice[];
  // Why the voices could not be loaded.
  error: AppText | null;
  // Set when it runs on the user's linked computer, where speech waits in a queue.
  computer?: ComputerView;
}

export interface SpeechOptions {
  modelId: string;
  language: LanguageCode;
  speed: number;
}

export const GENERATION_KINDS = ["speech", "dialogue", "changed", "sound", "dub"] as const;
export type GenerationKind = (typeof GENERATION_KINDS)[number];

export interface Generation {
  id: string;
  createdAt: string;
  kind: GenerationKind;
  text: string;
  characters: number;
  connectionId: string;
  connectionName: string;
  modelId: string;
  voiceId: string;
  voiceName: string;
  // A dubbed video is saved next to its audio.
  hasVideo: boolean;
  // The audio and the video together.
  bytes: number;
}

// Something that was said, with its place in the recording in seconds.
export interface TimedText {
  text: string;
  start: number;
  end: number;
  speaker: string;
}

export interface TimedTranscript {
  // Who spoke when, with punctuation.
  turns: TimedText[];
  // Single words. Some providers leave their punctuation out.
  words: TimedText[];
}

export interface DubLine {
  // Counted from 1 in the order the speakers are first heard.
  speaker: number;
  start: number;
  end: number;
  text: string;
  translation: string;
}

export interface ActionResult<T = undefined> {
  // "partial": some of a long text was generated and saved before an error stopped it.
  status: "success" | "partial" | "error";
  message: AppText;
  data?: T;
}
