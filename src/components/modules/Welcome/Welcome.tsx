"use client";

import { AudioLines, Captions, Clapperboard, MessagesSquare, Mic, Volume2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { useT } from "@/components/shared/Language";
import { LanguageSwitch } from "@/components/shared/LanguageSwitch";
import type { AppText } from "@/lib/i18n/text";
import { TERMS_PAGE } from "@/lib/terms";
import { SOURCE_URL } from "@/lib/welcome";
import { AboutTheApp } from "./AboutTheApp";
import { DownloadButton } from "./DownloadButton";
import { LearningVideo } from "./LearningVideo";
import { Questions } from "./Questions";
import { TwoWays } from "./TwoWays";
import { VoiceDemo } from "./VoiceDemo";

const ABILITIES: { icon: LucideIcon; title: AppText; description: AppText }[] = [
  { icon: Mic, title: "Clone voice", description: "Give a recording of 30 to 60 seconds, and any text is spoken in that voice." },
  { icon: Volume2, title: "Voice panel", description: "Write up to 20,000 characters. Correct a sentence later, and only that part is made again." },
  { icon: Clapperboard, title: "Dubbing", description: "Give a video or recording a new voice, in the same or another language. You check the lines before anything is spoken." },
  { icon: Captions, title: "Speech to text", description: "Turn a recording into text you can edit and copy." },
  { icon: MessagesSquare, title: "Dialogue", description: "Give each line its own voice and get one audio file." },
];

function Section({ id, title, description, children }: { id: string; title: AppText; description?: AppText; children: ReactNode }) {
  const t = useT();
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6">
      <h2 id={`${id}-title`} className="text-2xl font-semibold text-balance">
        {t(title)}
      </h2>
      {description && <p className="mt-2 max-w-prose text-muted-foreground">{t(description)}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

interface WelcomeProps {
  returnButton: ReactNode;
  startButton: ReactNode;
}

export function Welcome({ returnButton, startButton }: WelcomeProps) {
  const t = useT();

  // The browser looks for the #part of the address before this page is there.
  useEffect(() => {
    if (window.scrollY === 0) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <div className="mx-auto w-full max-w-5xl px-4">
      <header className="flex items-center gap-2 py-4 sm:gap-3">
        <p className="mr-auto flex items-center gap-2 font-semibold whitespace-nowrap">
          <AudioLines className="size-6 text-primary" aria-hidden="true" />
          Voice TTS
        </p>
        <LanguageSwitch />
        {returnButton}
      </header>
      <main className="space-y-20 pb-20">
        <div>
          <div className="max-w-2xl py-14 sm:py-20">
            <h1 className="text-4xl leading-tight font-semibold text-balance sm:text-6xl sm:leading-tight">{t("Any text, in your own voice")}</h1>
            <p className="mt-5 text-lg text-muted-foreground">
              {t("Give a short recording once. After that you only type, and your own computer speaks it in your voice, for free.")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <DownloadButton />
              {startButton}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{t("The app is for Windows 10 and 11. The website works in every browser, also on a phone.")}</p>
          </div>
          <VoiceDemo />
        </div>
        <Section id="video" title="Learn it in two minutes" description="From the first account to your own voice, step by step. The waiting is left out.">
          <LearningVideo />
        </Section>
        <Section id="abilities" title="What you can make">
          <ul className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
            {ABILITIES.map(({ icon: Icon, title, description }) => (
              <li key={t(title)} className="flex gap-3">
                <Icon className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <h3 className="font-semibold">{t(title)}</h3>
                  <p className="mt-1 text-muted-foreground">{t(description)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>
        <Section id="ways" title="Two ways to make the voice" description="Take one of them or both. You can change at any time.">
          <TwoWays />
        </Section>
        <Section id="app" title="The Windows app">
          <div className="max-w-prose">
            <AboutTheApp />
          </div>
        </Section>
        <Section id="questions" title="Common questions">
          <Questions />
        </Section>
      </main>
      <footer className="flex flex-wrap gap-x-6 gap-y-2 border-t py-6 text-sm text-muted-foreground [&_a]:py-1 [&_a]:underline-offset-4 [&_a:hover]:underline">
        <Link href={TERMS_PAGE}>{t("Terms and privacy")}</Link>
        <a href={SOURCE_URL} target="_blank" rel="noreferrer">
          {t("See the source code on GitHub")}
        </a>
      </footer>
    </div>
  );
}
