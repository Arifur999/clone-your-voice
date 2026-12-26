import type { TimedTranscript } from "@/types/tts.types";

export interface SpokenWord {
  word: string;
  start: number;
  end: number;
}

// For providers that time each word but do not tell speakers apart.
export const singleSpeaker = (text: string, words: SpokenWord[]): TimedTranscript => {
  const timed = words.map(({ word, start, end }) => ({ text: word, start, end, speaker: "" }));
  const first = timed.at(0);
  const last = timed.at(-1);
  return { turns: first && last ? [{ text, start: first.start, end: last.end, speaker: "" }] : [], words: timed };
};
