// The language of the app itself. The languages it can speak are in lib/languages.ts.
export const UI_LANGUAGES = [
  { code: "en", label: "EN", dates: "en-GB" },
  // Dates in Bangla words but with the digits 0-9, like the rest of the app.
  { code: "bn", label: "বাংলা", dates: "bn-BD-u-nu-latn" },
] as const;

export type UiLanguage = (typeof UI_LANGUAGES)[number]["code"];

export const LANGUAGE_COOKIE = "language";
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

export const toUiLanguage = (value: string | undefined): UiLanguage => (value === "bn" ? "bn" : "en");

// A cookie, so the server already writes the page in the right language.
export const saveUiLanguage = (language: UiLanguage) => {
  document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
};
