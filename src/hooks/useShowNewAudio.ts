"use client";

import { startTransition, useEffect, useState } from "react";

// Scrolls to audio that was just made. The list below a form is often outside the screen.
export function useShowNewAudio() {
  const [newId, setNewId] = useState<string>();

  useEffect(() => {
    if (newId) document.getElementById(newId)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [newId]);

  // In a transition, so it is only done together with the list that the action refreshed.
  return (id?: string) => startTransition(() => setNewId(id));
}
