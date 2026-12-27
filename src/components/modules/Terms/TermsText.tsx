"use client";

import { AudioLines } from "lucide-react";
import Link from "next/link";
import { useT } from "@/components/shared/Language";
import { LanguageSwitch } from "@/components/shared/LanguageSwitch";
import { Button } from "@/components/ui/button";
import { QUESTIONS_URL, TERMS, TERMS_DATE } from "@/lib/terms";

export function TermsText() {
  const t = useT();

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 font-semibold">
          <AudioLines className="size-6 text-primary" aria-hidden="true" />
          Voice TTS
        </p>
        <LanguageSwitch />
      </div>
      <h1 className="mt-8 text-2xl font-semibold">{t("Terms and privacy")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("Voice TTS is free, and nothing is sold in it. These are the rules for using it, and what happens with what you give it.")}{" "}
        {t("Last changed: {date}", { date: TERMS_DATE })}
      </p>
      {TERMS.map(({ title, points }) => (
        <section key={t(title)} className="mt-6">
          <h2 className="text-lg font-semibold">{t(title)}</h2>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            {points.map((point) => (
              <li key={t(point)}>{t(point)}</li>
            ))}
          </ul>
        </section>
      ))}
      <section className="mt-6">
        <h2 className="text-lg font-semibold">{t("Questions")}</h2>
        <p className="mt-2">
          {t("Is your voice used here without your permission, or do you have a question? Write on the page of this app on GitHub. Everybody can read what is written there.")}{" "}
          <a href={QUESTIONS_URL} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">
            {t("Open the page on GitHub")}
          </a>
        </p>
      </section>
      <Button asChild className="mt-8">
        <Link href="/">{t("Open the app")}</Link>
      </Button>
    </main>
  );
}
