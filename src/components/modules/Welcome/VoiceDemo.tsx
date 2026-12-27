"use client";

import { Pause, Play } from "lucide-react";
import { useRef, useState } from "react";
import { useLanguage, useT } from "@/components/shared/Language";
import type { AppText } from "@/lib/i18n/text";
import { cn } from "@/lib/utils";
import { WELCOME_MEDIA } from "@/lib/welcomeMedia";

interface Clip {
  name: "sample" | "clone";
  title: AppText;
}

const CLIPS: Clip[] = [
  { name: "sample", title: "The recording that was given" },
  { name: "clone", title: "A typed text, in the same voice" },
];

interface ClipPlayerProps extends Clip {
  // Only one of them is heard at a time.
  onPlay: (audio: HTMLAudioElement) => void;
}

function ClipPlayer({ name, title, onPlay }: ClipPlayerProps) {
  const t = useT();
  const { language } = useLanguage();
  const { text, peaks } = WELCOME_MEDIA[language][name];
  const audio = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  // From 0 to 1
  const [heard, setHeard] = useState(0);

  const toggle = () => {
    if (!audio.current) return;
    if (isPlaying) audio.current.pause();
    else void audio.current.play();
  };

  return (
    <figure>
      <figcaption className="text-sm text-muted-foreground">{t(title)}</figcaption>
      <div className="mt-3 flex items-center gap-4">
        <button
          type="button"
          onClick={toggle}
          aria-label={t(isPlaying ? "Stop: {title}" : "Listen: {title}", { title: t(title) })}
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground outline-none hover:bg-primary/80 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {isPlaying ? <Pause className="size-6 fill-current" aria-hidden="true" /> : <Play className="ml-0.5 size-6 fill-current" aria-hidden="true" />}
        </button>
        <div className="flex h-20 min-w-0 flex-1 items-center gap-px sm:h-28 sm:gap-0.5" aria-hidden="true">
          {peaks.map((peak, index) => (
            <span
              key={index}
              className={cn("min-w-px flex-1 rounded-full", index / peaks.length < heard ? "bg-primary" : "bg-primary/30")}
              style={{ height: `${Math.max(4, peak * 100)}%` }}
            />
          ))}
        </div>
      </div>
      <blockquote className="mt-3 text-lg sm:text-xl">{text}</blockquote>
      <audio
        ref={audio}
        src={`/learn/${name}-${language}.mp3`}
        preload="none"
        onPlay={(event) => {
          setIsPlaying(true);
          onPlay(event.currentTarget);
        }}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setHeard(0)}
        onTimeUpdate={({ currentTarget: { currentTime, duration } }) => setHeard(duration ? currentTime / duration : 0)}
      />
    </figure>
  );
}

// The same voice twice: as it was given, and saying something it never said.
export function VoiceDemo() {
  const t = useT();
  const { language } = useLanguage();
  const playing = useRef<HTMLAudioElement>(null);

  const stopOther = (audio: HTMLAudioElement) => {
    if (playing.current !== audio) playing.current?.pause();
    playing.current = audio;
  };

  return (
    <section aria-label={t("Listen to an example")} className="space-y-10 border-y py-10">
      {CLIPS.map((clip) => (
        <ClipPlayer key={`${clip.name}-${language}`} {...clip} onPlay={stopOther} />
      ))}
      <p className="text-sm text-muted-foreground">
        {t("A computer made both voices, so no real person is heard here. The second one comes from OmniVoice, a free model that can run on your computer.")}
      </p>
    </section>
  );
}
