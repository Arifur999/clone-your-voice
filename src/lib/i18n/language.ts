// The language of the app itself. The languages it can speak are in lib/languages.ts.
export const UI_LANGUAGES = [
  { code: "en", label: "EN" },
  { code: "bn", label: "বাংলা" },
] as const;

export type UiLanguage = (typeof UI_LANGUAGES)[number]["code"];

const IN_BANGLADESH = { timeZone: "Asia/Dhaka" } as const;
// In Bangla with the digits 0-9, like the rest of the app, and "সন্ধ্যা" instead of "PM".
const BANGLA = "bn-BD-u-nu-latn";
const DATES = {
  en: [new Intl.DateTimeFormat("en-GB", { ...IN_BANGLADESH, dateStyle: "medium", timeStyle: "short" })],
  bn: [
    new Intl.DateTimeFormat(BANGLA, { ...IN_BANGLADESH, dateStyle: "long" }),
    new Intl.DateTimeFormat(BANGLA, { ...IN_BANGLADESH, hour: "numeric", minute: "2-digit", dayPeriod: "short" }),
  ],
} satisfies Record<UiLanguage, Intl.DateTimeFormat[]>;

export const formatDate = (date: string, language: UiLanguage) => DATES[language].map((format) => format.format(new Date(date))).join(", ");

export const LANGUAGE_COOKIE = "language";
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

export const toUiLanguage = (value: string | undefined): UiLanguage => (value === "bn" ? "bn" : "en");

// A cookie, so the server already writes the page in the right language.
export const saveUiLanguage = (language: UiLanguage) => {
  document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
};
