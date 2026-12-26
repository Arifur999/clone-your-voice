import { bn } from "./bn";
import type { UiLanguage } from "./language";

export type TextKey = keyof typeof bn;

// A text that comes from somewhere else, such as the reason why something stopped.
interface InnerText {
  text: AppText;
}
type Value = string | number | InnerText;

// "Delete {name}?" -> "name"
type SlotOf<K extends string> = K extends `${string}{${infer Name}}${infer Rest}` ? Name | SlotOf<Rest> : never;
type ValuesOf<K extends string> = Record<SlotOf<K>, Value>;

// A text as data, so the server can send it and the screen can show it in either language.
// Only a text with a "{slot}" needs the longer form, and then it needs every value.
export type AppText = { [K in TextKey]: [SlotOf<K>] extends [never] ? K : { key: K; values: ValuesOf<K> } }[TextKey];

export interface Translate {
  <K extends TextKey>(key: K, ...values: [SlotOf<K>] extends [never] ? [] : [ValuesOf<K>]): string;
  (text: AppText): string;
}

const createTranslator = (language: UiLanguage) => {
  const translate = (text: AppText | TextKey, given?: Record<string, Value>): string => {
    const { key, values } = typeof text === "string" ? { key: text, values: given } : text;
    const show = (value: Value) => {
      if (typeof value === "number") return value.toLocaleString("en");
      return typeof value === "string" ? value : translate(value.text);
    };
    const sentence: string = language === "bn" ? bn[key] : key;
    return sentence.replace(/\{(\w+)\}/g, (slot, name: string) => {
      const value = (values as Record<string, Value> | undefined)?.[name];
      return value === undefined ? slot : show(value);
    });
  };
  return translate as Translate;
};

export const TRANSLATORS: Record<UiLanguage, Translate> = { en: createTranslator("en"), bn: createTranslator("bn") };

export const isTextKey = (text: string): text is TextKey => Object.hasOwn(bn, text);
