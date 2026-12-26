"use client";

import { useState } from "react";
import { DEFAULT_LANGUAGE, type LanguageCode } from "@/lib/languages";
import { SPEED } from "@/lib/limits";
import type { EngineStart } from "@/lib/tts/pickStart";
import type { Workspace } from "@/types/tts.types";
import { useApiChoice } from "./useApiChoice";

// Everything a form with a speaking voice needs to know, except the voice itself.
export function useEngine(workspaces: Workspace[], start: EngineStart) {
  const choice = useApiChoice(
    workspaces.map(({ connection, models }) => ({ id: connection.id, name: connection.name, models })),
    start,
  );
  const [language, setLanguage] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [speed, setSpeed] = useState(SPEED.normal);

  const workspace = workspaces.find(({ connection }) => connection.id === choice.api?.id);

  return {
    choice,
    workspace,
    model: choice.model,
    language,
    speed: choice.model?.hasSpeed ? speed : SPEED.normal,
    voices: workspace?.voices ?? [],
    setLanguage,
    setSpeed,
  };
}

export type Engine = ReturnType<typeof useEngine>;
