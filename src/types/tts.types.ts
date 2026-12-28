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
  // The sample it was cloned from, if the user kept that too.
  sampleId: string | null;
}

// A recording of a voice that the user keeps, to clone it again with another API or model.
export interface SavedSample {
  id: string;
  name: string;
  seconds: number;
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
  // Set when it was spoken from a text part by part, so a part of it can be made again. Null for
  // everything else, and for audio from before the app kept the parts.
  speech: { language: LanguageCode; speed: number; versionOf: string | null } | null;
  // A dubbed video is saved next to its audio.
  hasVideo: boolean;
  // The audio and the video together.
  bytes: number;
}

// What a text was spoken with. The speed is the one that was asked for.
export interface SpeechSetup {
  connectionId: string;
  modelId: string;
  language: LanguageCode;
  speed: number;
}

export interface AudioPart {
  voiceId: string;
  voiceName: string;
  text: string;
  // How much of the audio it is.
  bytes: number;
  // False for a part that is not in the audio, because the work stopped before it.
  isMade: boolean;
}

// What spoke saved audio. In the beginning the language and the speed were not saved.
export interface SpokenSetup extends Omit<SpeechSetup, "language" | "speed"> {
  connectionName: string;
  language: LanguageCode | null;
  speed: number | null;
}

// Saved audio of which single parts can be made again.
export interface EditableAudio {
  id: string;
  kind: Extract<GenerationKind, "speech" | "dialogue">;
  // The audio that it and all its other versions started with.
  firstId: string;
  setup: SpokenSetup;
  parts: AudioPart[];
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
  // The text that the translation belongs to, once the user changed the line. Null when there was
  // no translation yet.
  translatedText?: string | null;
}

// The lines that a linked computer found in a recording, which the app still has.
export interface DubDraft {
  recording: { draftId: string; name: string };
  from: LanguageCode;
  to: LanguageCode;
  // Null when the user writes the translation.
  translatorId: string | null;
  lines: DubLine[];
  translationProblem: AppText | null;
  // Why it did not hear everything.
  readingProblem: AppText | null;
}

// A recording that a linked computer has listened to.
export interface Recorded {
  id: string;
  // Two of them may have the same name.
  name: string;
  sentAt: string;
}

// One whose lines the user still has to check.
export interface RecordedLines extends Recorded {
  languages: { from: LanguageCode; to: LanguageCode } | null;
}

// What it heard in there.
export interface HeardText extends Recorded {
  text: string;
  // Why it is not everything.
  problem: AppText | null;
}

export interface ActionResult<T = undefined> {
  // "partial": some of a long text was generated and saved before an error stopped it.
  status: "success" | "partial" | "error";
  message: AppText;
  data?: T;
}
