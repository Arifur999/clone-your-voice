"use client";

import { Play, Square } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";

// Plays the provider's own sample of a voice. Give it a `key` per voice, so switching voices
// also stops the old sample.
export function VoiceSample({ url }: { url: string }) {
  const t = useT();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      return;
    }
    audio.currentTime = 0;
    audio.play().catch(() => toast.error(t("The voice sample could not be played.")));
  };

  return (
    <>
      <Button type="button" variant="outline" size="icon" onClick={toggle} aria-label={t(isPlaying ? "Stop voice sample" : "Play voice sample")}>
        {isPlaying ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}
      </Button>
      <audio ref={audioRef} src={url} preload="none" onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} onEnded={() => setIsPlaying(false)} />
    </>
  );
}
