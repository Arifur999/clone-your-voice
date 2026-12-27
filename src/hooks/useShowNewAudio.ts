"use client";

import { useEffect, useState } from "react";

const LOOK_MS = 100;
// After this it is no longer a surprise when the page moves.
const PATIENCE_MS = 5_000;

// Scrolls to audio that was just made. The list below a form is often outside the screen, and the
// audio is there a moment after its action is done.
export function useShowNewAudio() {
  const [newId, setNewId] = useState<string>();

  useEffect(() => {
    if (!newId) return;
    const until = Date.now() + PATIENCE_MS;
    const timer = setInterval(() => {
      const audio = document.getElementById(newId);
      if (!audio && Date.now() < until) return;
      audio?.scrollIntoView({ block: "center", behavior: "smooth" });
      // Only once, and not again when the user comes back to this page.
      setNewId(undefined);
    }, LOOK_MS);
    return () => clearInterval(timer);
  }, [newId]);

  return setNewId;
}
