import type { TextKey } from "./i18n/text";

export const LANGUAGES = [
  { code: "bn", label: "Bangla", locale: "bn-BD" },
  { code: "en", label: "English", locale: "en-US" },
  { code: "hi", label: "Hindi", locale: "hi-IN" },
  { code: "ur", label: "Urdu", locale: "ur-PK" },
  { code: "ar", label: "Arabic", locale: "ar-EG" },
] as const satisfies { code: string; label: TextKey; locale: string }[];

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

export const LANGUAGE_CODES = LANGUAGES.map((language) => language.code);

export const DEFAULT_LANGUAGE: LanguageCode = "bn";

const infoOf = (code: LanguageCode) => LANGUAGES.find((language) => language.code === code) ?? LANGUAGES[0];
export const languageLabel = (code: LanguageCode) => infoOf(code).label;
export const languageLocale = (code: LanguageCode) => infoOf(code).locale;
