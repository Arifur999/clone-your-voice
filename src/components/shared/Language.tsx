"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useEffect, useState, useTransition, type ReactNode } from "react";
import { tellDesktop } from "@/lib/desktop/bridge";
import { saveUiLanguage, type UiLanguage } from "@/lib/i18n/language";
import { TRANSLATORS, type AppText } from "@/lib/i18n/text";

interface LanguageChoice {
  language: UiLanguage;
  setLanguage: (language: UiLanguage) => void;
}

const LanguageContext = createContext<LanguageChoice>({ language: "en", setLanguage: () => {} });

export function LanguageProvider({ initial, children }: { initial: UiLanguage; children: ReactNode }) {
  const [language, setLanguage] = useState(initial);
  const [, startTransition] = useTransition();
  const router = useRouter();

  // Tells screen readers and the browser's own translator. The server cannot: <html> is made
  // before the cookie is read.
  useEffect(() => {
    document.documentElement.lang = language;
    tellDesktop({ type: "language", language });
  }, [language]);

  const choose = (next: UiLanguage) => {
    // Every text changes at once, and what the user typed stays.
    setLanguage(next);
    saveUiLanguage(next);
    // The server writes the name on the browser tab.
    startTransition(() => router.refresh());
  };

  return <LanguageContext value={{ language, setLanguage: choose }}>{children}</LanguageContext>;
}

export const useLanguage = () => use(LanguageContext);

// const t = useT(); t("Delete {name}?", { name })
export const useT = () => TRANSLATORS[useLanguage().language];

// A text inside a Server Component, which cannot use a hook.
export function T({ text }: { text: AppText }) {
  return useT()(text);
}
