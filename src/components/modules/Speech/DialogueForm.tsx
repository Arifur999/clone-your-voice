"use client";

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { generateAudioAction } from "@/app/_actions/speech.actions";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/useAction";
import { useShowNewAudio } from "@/hooks/useShowNewAudio";
import { MAX_DIALOGUE_LINES } from "@/lib/limits";
import { pickVoice, type EngineStart } from "@/lib/tts/pickStart";
import type { Workspace } from "@/types/tts.types";
import { EngineFields } from "./EngineFields";
import { useEngine } from "@/hooks/useEngine";
import { VoiceSelect } from "@/components/shared/VoiceSelect";

interface Line {
  key: number;
  voiceId: string;
  text: string;
}

export function DialogueForm({ workspaces, start }: { workspaces: Workspace[]; start: EngineStart }) {
  const t = useT();
  const engine = useEngine(workspaces, start);
  const [lines, setLines] = useState<Line[]>([
    { key: 1, voiceId: "", text: "" },
    { key: 2, voiceId: "", text: "" },
  ]);
  const { run, isPending, problem } = useAction<string>(engine.choice.key, [lines, engine.language, engine.speed]);
  const showNewAudio = useShowNewAudio();

  const voiceIdOf = (line: Line) => pickVoice(engine.voices, line.voiceId)?.id ?? "";

  const updateLine = (key: number, change: Partial<Line>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...change } : line)));

  const removeLine = (key: number) => setLines((current) => current.filter((line) => line.key !== key));

  // In most conversations two people take turns, so a new line gets the voice from two lines up.
  const addLine = () =>
    setLines((current) => [
      ...current,
      { key: Math.max(0, ...current.map((line) => line.key)) + 1, voiceId: current.at(-2)?.voiceId ?? "", text: "" },
    ]);

  const moveLine = (from: number, to: number) =>
    setLines((current) => {
      const next = [...current];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    // A line that is still empty has nothing to say.
    const written = lines.filter(({ text }) => text.trim());
    run(
      () =>
        generateAudioAction({
          kind: "dialogue",
          connectionId: engine.workspace?.connection.id,
          modelId: engine.model?.id,
          language: engine.language,
          speed: engine.speed,
          lines: (written.length > 0 ? written : lines).map((line) => ({ voiceId: voiceIdOf(line), text: line.text })),
        }),
      ({ data }) => showNewAudio(data),
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <EngineFields engine={engine} />

      <ol className="space-y-3">
        {lines.map((line, index) => (
          <li key={line.key} className="space-y-2 rounded-lg border p-3">
            <div className="flex items-center gap-1">
              <div className="mr-auto w-full max-w-64 min-w-0">
                <VoiceSelect
                  label={t("Voice for line {number}", { number: index + 1 })}
                  voices={engine.voices}
                  value={voiceIdOf(line)}
                  onChange={(voiceId) => updateLine(line.key, { voiceId })}
                />
              </div>
              <Button type="button" variant="ghost" size="icon-sm" disabled={index === 0} onClick={() => moveLine(index, index - 1)} aria-label={t("Move line {number} up", { number: index + 1 })}>
                <ArrowUp aria-hidden="true" />
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" disabled={index === lines.length - 1} onClick={() => moveLine(index, index + 1)} aria-label={t("Move line {number} down", { number: index + 1 })}>
                <ArrowDown aria-hidden="true" />
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" disabled={lines.length === 1} onClick={() => removeLine(line.key)} aria-label={t("Remove line {number}", { number: index + 1 })}>
                <X aria-hidden="true" />
              </Button>
            </div>
            <Textarea
              value={line.text}
              onChange={(event) => updateLine(line.key, { text: event.target.value })}
              aria-label={t("Line {number}", { number: index + 1 })}
              placeholder={t("What does this person say?")}
              className="min-h-16 text-base leading-relaxed md:text-base"
            />
          </li>
        ))}
      </ol>

      {problem && <Message isError={problem.status === "error"}>{t(problem.message)}</Message>}

      <div className="flex flex-wrap gap-3">
        <SubmitButton label={t("Generate dialogue")} pendingLabel={t("Generating...")} isPending={isPending} disabled={engine.voices.length === 0 || !engine.model} />
        <Button type="button" variant="outline" size="lg" onClick={addLine} disabled={lines.length >= MAX_DIALOGUE_LINES}>
          <Plus aria-hidden="true" />
          {t("Add line")}
        </Button>
      </div>
    </form>
  );
}
