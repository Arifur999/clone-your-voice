"use client";

import { useState, type ComponentProps } from "react";
import type { EngineStart } from "@/lib/tts/pickStart";
import type { Workspace } from "@/types/tts.types";
import { LinesStep } from "./LinesStep";
import { SourceStep, type DubScript } from "./SourceStep";

interface DubbingStudioProps extends Omit<ComponentProps<typeof SourceStep>, "onRead"> {
  workspaces: Workspace[];
  start: EngineStart;
}

export function DubbingStudio({ workspaces, start, ...apis }: DubbingStudioProps) {
  const [script, setScript] = useState<DubScript | null>(null);

  return script ? (
    <LinesStep script={script} workspaces={workspaces} start={start} onBack={() => setScript(null)} />
  ) : (
    <SourceStep {...apis} onRead={setScript} />
  );
}
