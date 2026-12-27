"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { AppText } from "@/lib/i18n/text";
import type { ActionResult } from "@/types/tts.types";
import { useAskBeforeLeaving } from "./useAskBeforeLeaving";

const WAIT_MS = 1_000;

// Saves what somebody changes, as soon as they stop for a moment. `save` is null when there is no
// place for it.
export function useAutosave<T>(value: T, save: ((value: T) => Promise<ActionResult>) | null) {
  const [first] = useState(value);
  const [saved, setSaved] = useState(value);
  const [problem, setProblem] = useState<AppText | null>(null);
  const isSaved = save === null || Object.is(value, saved);

  const store = useEffectEvent(async () => {
    if (isSaved) return;
    // An action only throws when the app itself cannot be reached.
    const answer = await save(value).catch((): ActionResult => ({ status: "error", message: "Could not reach the app. Check that it is still running." }));
    const isDone = answer.status === "success";
    setProblem(isDone ? null : answer.message);
    if (isDone) setSaved(value);
  });

  useEffect(() => {
    const timer = setTimeout(() => void store(), WAIT_MS);
    return () => clearTimeout(timer);
  }, [value]);

  // Somebody goes on to another page of the app before that.
  useEffect(() => () => void store(), []);

  useAskBeforeLeaving(!isSaved);
  return { isSaved, hasSaved: !Object.is(saved, first), problem };
}
