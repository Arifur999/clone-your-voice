"use client";

import { useCallback } from "react";

// Plays a file that is still only in the browser.
export function FilePlayer({ file, label }: { file: File; label: string }) {
  const loadFile = useCallback(
    (player: HTMLMediaElement | null) => {
      if (!player) return;
      const url = URL.createObjectURL(file);
      player.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [file],
  );

  return file.type.startsWith("video/") && !file.name.startsWith("recording.") ? (
    <video ref={loadFile} controls className="max-h-80 w-full rounded-lg bg-muted" aria-label={label} />
  ) : (
    <audio ref={loadFile} controls className="h-10 w-full" aria-label={label} />
  );
}
