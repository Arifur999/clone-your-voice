import { DEFAULT_LANGUAGE, type LanguageCode } from "@/lib/languages";

// Going by the letters of a text, to fill in a form. The first that fits counts, because other
// languages often borrow English words.
const LETTERS: [RegExp, LanguageCode][] = [
  [/[\u0980-\u09ff]/, "bn"],
  [/[\u0904-\u0939]/, "hi"],
  // Letters that Arabic does not have.
  [/[\u0679\u0688\u0691\u06ba\u06d2\u06af\u0686\u067e]/, "ur"],
  [/[\u0620-\u064a]/, "ar"],
  [/[a-z]/i, "en"],
];

export const guessLanguage = (text: string): LanguageCode => LETTERS.find(([letters]) => letters.test(text))?.[1] ?? DEFAULT_LANGUAGE;
