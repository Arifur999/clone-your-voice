"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const pauseAll = (except?: EventTarget | null) => {
  for (const player of document.querySelectorAll<HTMLMediaElement>("audio, video")) if (player !== except) player.pause();
};

// Only one recording or video is heard at a time. And none of a page that was left: Next.js keeps
// that page hidden, where it would play on without a button to stop it.
export function OneSound() {
  const pathname = usePathname();

  useEffect(() => {
    const pauseOthers = ({ target }: Event) => pauseAll(target);
    // A play event does not bubble, but it can be caught on its way down.
    document.addEventListener("play", pauseOthers, true);
    return () => document.removeEventListener("play", pauseOthers, true);
  }, []);

  useEffect(() => () => pauseAll(), [pathname]);

  return null;
}
