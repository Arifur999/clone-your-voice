"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/components/shared/Language";
import type { AudioPart } from "@/types/tts.types";

// Plays single parts of one audio. The browser reads an MP3 with the same number of bytes for
// every second, so the place of a part in the file is also its place in time.
export function usePartPlayer(parts: AudioPart[]) {
  const t = useT();
  const playerRef = useRef<HTMLAudioElement>(null);
  const endRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);

  const total = parts.reduce((sum, { bytes }) => sum + bytes, 0);
  const startOf = (index: number) => (total === 0 ? 0 : parts.slice(0, index).reduce((sum, { bytes }) => sum + bytes, 0) / total);

  const toggle = (index: number) => {
    const player = playerRef.current;
    if (!player) return;
    if (playing === index) return player.pause();
    // Not known yet when the audio is still loading. Then the whole of it is played.
    const length = Number.isFinite(player.duration) ? player.duration : 0;
    player.currentTime = startOf(index) * length;
    endRef.current = length > 0 && index < parts.length - 1 ? startOf(index + 1) * length : null;
    setPlaying(index);
    player.play().catch(() => {
      setPlaying(null);
      toast.error(t("The audio could not be played."));
    });
  };

  const stop = () => {
    endRef.current = null;
    setPlaying(null);
  };

  return {
    playing,
    toggle,
    playerProps: {
      ref: playerRef,
      onTimeUpdate: () => {
        if (endRef.current !== null && playerRef.current && playerRef.current.currentTime >= endRef.current) playerRef.current.pause();
      },
      onPause: stop,
      onEnded: stop,
    },
  };
}
