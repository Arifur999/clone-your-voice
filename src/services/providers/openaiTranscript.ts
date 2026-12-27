import type { TimedText, TimedTranscript } from "@/types/tts.types";
import { singleSpeaker, type SpokenWord } from "./singleSpeaker";

// What /audio/transcriptions of OpenAI, and everything that copies it, answers.
export interface OpenAiTranscript {
  text: string;
  words?: SpokenWord[];
  segments?: Omit<TimedText, "speaker">[];
}

export const TIMED_OPTIONS = { response_format: "verbose_json", "timestamp_granularities[]": "word" };

// Null when it does not say when anything was spoken.
export const toTimed = ({ text, words, segments }: OpenAiTranscript): TimedTranscript | null => {
  if (words?.length) return singleSpeaker(text, words);
  // Some servers only time whole sentences.
  if (segments?.length) return { turns: segments.map(({ text: said, start, end }) => ({ text: said, start, end, speaker: "" })), words: [] };
  return null;
};
