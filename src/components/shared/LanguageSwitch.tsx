"use client";

import { useLanguage, useT } from "@/components/shared/Language";
import { UI_LANGUAGES } from "@/lib/i18n/language";
import { cn } from "@/lib/utils";

export function LanguageSwitch() {
  const { language, setLanguage } = useLanguage();
  const t = useT();

  return (
    <div role="group" aria-label={t("Language of the app")} className="flex shrink-0 rounded-lg border p-0.5">
      {UI_LANGUAGES.map(({ code, label }) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={language === code}
          onClick={() => setLanguage(code)}
          className={cn(
            "h-7 rounded-md px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            language === code ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
