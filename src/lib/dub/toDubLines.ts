import { splitText } from "@/lib/tts/splitText";
import type { DubLine, TimedText, TimedTranscript } from "@/types/tts.types";

// A sentence ends at a danda, "!", "?" or their Urdu and Arabic forms, or at a full stop that
// is followed by a space (so "3.5" stays whole).
const SENTENCE_END = /(?<=[।॥!?؟۔]["'”’)]*)(?![।॥!?؟۔"'”’)])\s*|(?<=\.["'”’)]*)\s+/u;

// About 20 seconds aloud. Cuts speech that was written down without any punctuation.
const MAX_LINE_LENGTH = 300;

const countLetters = (text: string) => text.match(/[\p{L}\p{N}]/gu)?.length ?? 0;

// Finds when each sentence of a turn is spoken. Providers time words without saying which
// sentence they belong to, so letters are counted along both until they line up.
const timeSentences = (turn: TimedText, words: TimedText[]) => {
  const sentences = turn.text
    .split(SENTENCE_END)
    .flatMap((sentence) => splitText(sentence, MAX_LINE_LENGTH))
    .filter((sentence) => countLetters(sentence) > 0);
  const totalLetters = countLetters(turn.text);

  const timeAt = (letters: number, edge: "start" | "end") => {
    let counted = 0;
    for (const word of words) {
      counted += countLetters(word.text);
      if (edge === "start" ? counted > letters : counted >= letters) return word[edge];
    }
    // No word times: assume an even speaking pace.
    return words.at(-1)?.[edge] ?? turn.start + ((turn.end - turn.start) * letters) / totalLetters;
  };

  let lettersBefore = 0;
  return sentences.map((sentence) => {
    const start = timeAt(lettersBefore, "start");
    lettersBefore += countLetters(sentence);
    return { text: sentence, start, end: Math.max(start, timeAt(lettersBefore, "end")) };
  });
};

// One line per sentence, so the dub can follow the pauses of the original.
export const toDubLines = ({ turns, words }: TimedTranscript): DubLine[] => {
  const speakers = [...new Set(turns.map((turn) => turn.speaker))];
  return turns.flatMap((turn) => {
    const spoken = words.filter(({ start, end }) => (start + end) / 2 >= turn.start && (start + end) / 2 <= turn.end);
    return timeSentences(turn, spoken).map((sentence) => ({ ...sentence, speaker: speakers.indexOf(turn.speaker) + 1, translation: "" }));
  });
};
