"use client";

import { Play, Square } from "lucide-react";
import { useRef, useState, type SyntheticEvent } from "react";
import { toast } from "sonner";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";

const MAX_SECONDS = 5;

interface VoiceSampleProps {
  url: string;
  // Plays as soon as it appears, for a voice that was just chosen.
  isAutomatic?: boolean;
}

// Plays the first seconds of a voice. Give it a `key` per voice, so switching voices also stops
// the old sample.
export function VoiceSample({ url, isAutomatic = false }: VoiceSampleProps) {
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

  const stopInTime = ({ currentTarget: audio }: SyntheticEvent<HTMLAudioElement>) => {
    if (audio.currentTime >= MAX_SECONDS) audio.pause();
  };

  return (
    <>
      <Button type="button" variant="outline" size="icon" onClick={toggle} aria-label={t(isPlaying ? "Stop voice sample" : "Play voice sample")}>
        {isPlaying ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}
      </Button>
      <audio
        ref={audioRef}
        src={url}
        preload="none"
        autoPlay={isAutomatic}
        onPlay={() => setIsPlaying(true)}
        onTimeUpdate={stopInTime}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
      />
    </>
  );
}
