import type { LanguageCode } from "@/lib/languages";
import type { TranslationInput } from "@/lib/dub/translation";
import type { Connection, ProviderVoice, SpeechOptions, TimedTranscript } from "@/types/tts.types";

export interface SynthesizeInput extends SpeechOptions {
  text: string;
  voiceId: string;
}

export interface TranscribeInput {
  audio: File;
  language: LanguageCode;
}

export interface CloneInput {
  name: string;
  language: LanguageCode;
  clip: File;
  // The speaker reading the consent sentence, for providers that ask for it.
  consentClip?: File;
}

export interface ChangeVoiceInput {
  modelId: string;
  recording: Buffer;
  // Speech in the wanted voice. Both are MP3s.
  reference: Buffer;
}

export interface SoundInput {
  modelId: string;
  prompt: string;
  seconds: number;
}

// What one kind of API can do. Adding a provider means writing one of these and listing it in
// lib/providers/catalog.ts (whose `tasks` must match) and services/providers/index.ts.
export interface SpeechProvider {
  // A cheap call that fails when the key or the base URL is wrong.
  check(connection: Connection): Promise<void>;
  listVoices?(connection: Connection): Promise<ProviderVoice[]>;
  // The MP3 behind /api/voices, for an API whose samples the browser cannot open itself.
  readSample?(connection: Connection, voiceId: string): Promise<Buffer>;
  // Always an MP3, and always the same format for one connection, so pieces can be joined.
  synthesize?(connection: Connection, input: SynthesizeInput): Promise<Buffer>;
  cloneVoice?(connection: Connection, input: CloneInput): Promise<{ id: string; isReady: boolean }>;
  deleteVoice?(connection: Connection, voiceId: string): Promise<void>;
  transcribe?(connection: Connection, input: TranscribeInput): Promise<string>;
  transcribeTimed?(connection: Connection, input: TranscribeInput): Promise<TimedTranscript>;
  // Returns the model's raw answer, for parseTranslations.
  translate?(connection: Connection, input: TranslationInput): Promise<string>;
  changeVoice?(connection: Connection, input: ChangeVoiceInput): Promise<Buffer>;
  makeSound?(connection: Connection, input: SoundInput): Promise<Buffer>;
}
