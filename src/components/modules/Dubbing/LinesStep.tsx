"use client";

import { useState, type FormEvent } from "react";
import { makeDubAction } from "@/app/_actions/dub.actions";
import { ApiModelFields } from "@/components/shared/ApiModelFields";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { VoiceSelect } from "@/components/shared/VoiceSelect";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/useAction";
import { useEngine } from "@/hooks/useEngine";
import { languageLabel } from "@/lib/languages";
import { PIECE_LENGTH, SPEED } from "@/lib/limits";
import { sendForm } from "@/lib/sendForm";
import { pickVoice, type EngineStart } from "@/lib/tts/pickStart";
import type { DubLine, Workspace } from "@/types/tts.types";
import { DubLineEditor } from "./DubLineEditor";
import type { DubScript } from "./SourceStep";

interface LinesStepProps {
  script: DubScript;
  workspaces: Workspace[];
  start: EngineStart;
  onBack: () => void;
}

// Step 2: correct the lines, give each speaker a voice, and make the dub.
export function LinesStep({ script, workspaces, start, onBack }: LinesStepProps) {
  const t = useT();
  const engine = useEngine(workspaces, start);
  const [lines, setLines] = useState(script.lines);
  // The chosen voice id of each speaker.
  const [voiceIds, setVoiceIds] = useState<Record<number, string>>({});
  const { run, isPending, problem } = useAction();

  const speakers = [...new Set(lines.map((line) => line.speaker))].sort((a, b) => a - b);
  const voiceIdOf = (speaker: number) => pickVoice(engine.voices, voiceIds[speaker] ?? start.voiceId)?.id ?? "";
  const emptyLines = lines.filter((line) => !line.translation.trim()).length;

  const updateLine = (index: number, change: Partial<DubLine>) =>
    setLines((current) => current.map((line, i) => (i === index ? { ...line, ...change } : line)));

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Holds the "keepsOriginal" checkbox.
    const form = new FormData(event.currentTarget);
    form.set("recording", script.recording);
    form.set("connectionId", engine.workspace?.connection.id ?? "");
    form.set("modelId", engine.model?.id ?? "");
    form.set("language", script.to);
    form.set("speed", String(SPEED.normal));
    form.set("lines", JSON.stringify(lines.map(({ start, translation, speaker }) => ({ start, translation, voiceId: voiceIdOf(speaker) }))));
    run(() => sendForm(makeDubAction, form));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="mr-auto min-w-0 text-sm break-all text-muted-foreground">
          {t("{file}, {from} to {to}", { file: script.recording.name, from: t(languageLabel(script.from)), to: t(languageLabel(script.to)) })}
        </p>
        <Button type="button" variant="outline" onClick={onBack} disabled={isPending}>
          {t("Use another recording")}
        </Button>
      </div>
      {script.translationProblem && (
        <Message isError>
          {t("{reason} The lines are below, so you can write the translation yourself, or go back and try again.", {
            reason: { text: script.translationProblem },
          })}
        </Message>
      )}

      <ol className="space-y-3">
        {lines.map((line, index) => (
          <DubLineEditor
            key={index}
            number={index + 1}
            line={line}
            script={script}
            maxLength={PIECE_LENGTH}
            // One more than there are, so a speaker the API missed can be added.
            speakerCount={Math.max(...speakers) + 1}
            onChange={(change) => updateLine(index, change)}
          />
        ))}
      </ol>

      <div className="grid gap-5 sm:grid-cols-2">
        <ApiModelFields choice={engine.choice} />
        {speakers.map((speaker) => (
          <Field key={speaker} id={`voice-${speaker}`} label={speakers.length === 1 ? t("Voice") : t("Voice for speaker {number}", { number: speaker })}>
            <VoiceSelect
              id={`voice-${speaker}`}
              voices={engine.voices}
              value={voiceIdOf(speaker)}
              onChange={(voiceId) => setVoiceIds((current) => ({ ...current, [speaker]: voiceId }))}
            />
          </Field>
        ))}
      </div>
      {engine.workspace?.error && <Message isError>{t(engine.workspace.error)}</Message>}

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="keepsOriginal" className="mt-0.5 size-4 shrink-0 accent-primary" />
        {t("Keep the original sound quietly underneath. This also keeps its music, but you still hear the old voice a little.")}
      </label>

      {problem && <Message isError={problem.status === "error"}>{t(problem.message)}</Message>}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SubmitButton
          label={t("Make the dub")}
          pendingLabel={t("Dubbing...")}
          isPending={isPending}
          disabled={engine.voices.length === 0 || emptyLines === lines.length}
        />
        <p className="text-sm text-muted-foreground">
          {emptyLines > 0 && emptyLines < lines.length
            ? t("{empty} of {total} lines are empty and stay silent.", { empty: emptyLines, total: lines.length })
            : t("Lines are spoken one by one, so a long recording takes a few minutes.")}
        </p>
      </div>
    </form>
  );
}
