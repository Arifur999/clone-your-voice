"use client";

import { useState, type ComponentProps } from "react";
import type { EngineStart } from "@/lib/tts/pickStart";
import type { RecordedLines, Workspace } from "@/types/tts.types";
import { DraftList } from "./DraftList";
import { LinesStep } from "./LinesStep";
import { SourceStep, type DubScript } from "./SourceStep";

interface DubbingStudioProps extends Omit<ComponentProps<typeof SourceStep>, "onRead"> {
  workspaces: Workspace[];
  drafts: RecordedLines[];
  start: EngineStart;
}

export function DubbingStudio({ workspaces, start, drafts, ...apis }: DubbingStudioProps) {
  const [script, setScript] = useState<DubScript | null>(null);
  if (script) return <LinesStep script={script} workspaces={workspaces} start={start} onBack={() => setScript(null)} />;

  // Lines that the user wanted to write can still be translated.
  const withTranslator = (draft: DubScript): DubScript => ({ ...draft, translatorId: draft.translatorId ?? apis.translators[0]?.id ?? null });
  return (
    <>
      <DraftList drafts={drafts} onOpen={(draft) => setScript(withTranslator(draft))} />
      <SourceStep {...apis} onRead={(read) => setScript(withTranslator(read))} />
    </>
  );
}
