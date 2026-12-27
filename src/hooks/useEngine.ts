"use client";

import { useState } from "react";
import { DEFAULT_LANGUAGE, type LanguageCode } from "@/lib/languages";
import { SPEED } from "@/lib/limits";
import { canSpeakWith } from "@/lib/local/modelVoices";
import type { EngineStart } from "@/lib/tts/pickStart";
import type { Workspace } from "@/types/tts.types";
import { useApiChoice } from "./useApiChoice";

// Everything a form with a speaking voice needs to know, except the voice itself.
export function useEngine(workspaces: Workspace[], start: EngineStart) {
  const choice = useApiChoice(
    workspaces.map(({ connection, models }) => ({ id: connection.id, name: connection.name, models })),
    start,
  );
  const [language, setLanguage] = useState<LanguageCode>(start.language ?? DEFAULT_LANGUAGE);
  const [speed, setSpeed] = useState(start.speed ?? SPEED.normal);

  const workspace = workspaces.find(({ connection }) => connection.id === choice.api?.id);

  return {
    choice,
    workspace,
    model: choice.model,
    language,
    speed,
    // Only what the chosen model can speak with.
    voices: workspace?.voices.filter(({ id }) => canSpeakWith(choice.model?.id ?? "", id)) ?? [],
    // Also when another API is chosen, because it may still be working.
    computer: workspaces.find(({ computer }) => computer)?.computer,
    setLanguage,
    setSpeed,
  };
}

export type Engine = ReturnType<typeof useEngine>;
