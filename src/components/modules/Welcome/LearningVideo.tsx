"use client";

import { useRef } from "react";
import { useLanguage, useT } from "@/components/shared/Language";
import { formatTime } from "@/lib/formatTime";
import { UI_LANGUAGES } from "@/lib/i18n/language";
import { CHAPTERS } from "@/lib/welcome";
import { WELCOME_MEDIA } from "@/lib/welcomeMedia";

export function LearningVideo() {
  const t = useT();
  const { language } = useLanguage();
  const { chapters } = WELCOME_MEDIA[language];
  const video = useRef<HTMLVideoElement>(null);

  const playFrom = (seconds: number) => {
    if (!video.current) return;
    video.current.currentTime = seconds;
    void video.current.play();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
      {/* A new one for each language: a video keeps playing its old file otherwise. */}
      <video
        key={language}
        ref={video}
        controls
        playsInline
        preload="none"
        poster={`/learn/${language}.jpg`}
        aria-label={t("Learning video")}
        className="aspect-video w-full rounded-lg border bg-muted"
      >
        <source src={`/learn/${language}.mp4`} type="video/mp4" />
        <track default kind="captions" src={`/learn/${language}.vtt`} srcLang={language} label={UI_LANGUAGES.find(({ code }) => code === language)?.label} />
      </video>
      <ol aria-label={t("Parts of the video")} className="space-y-1">
        {CHAPTERS.map(({ id, title }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => playFrom(chapters[id] ?? 0)}
              className="flex min-h-10 w-full items-baseline gap-3 rounded-lg px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="text-muted-foreground tabular-nums">{formatTime(chapters[id] ?? 0)}</span>
              {t(title)}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
