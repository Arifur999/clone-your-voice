"use client";

import { Languages } from "lucide-react";
import { useState, type FormEvent } from "react";
import { correctLinesAction, makeDubAction, translateLinesAction } from "@/app/_actions/dub.actions";
import { ApiModelFields } from "@/components/shared/ApiModelFields";
import { AutosaveNote } from "@/components/shared/AutosaveNote";
import { ComputerStatus } from "@/components/shared/ComputerStatus";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { ModelLanguageNote } from "@/components/shared/ModelLanguageNote";
import { NoModelYet } from "@/components/shared/NoModelYet";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { VoiceSelect } from "@/components/shared/VoiceSelect";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/useAction";
import { useAskBeforeLeaving } from "@/hooks/useAskBeforeLeaving";
import { useAutosave } from "@/hooks/useAutosave";
import { useEngine } from "@/hooks/useEngine";
import { useShowNewAudio } from "@/hooks/useShowNewAudio";
import { languageLabel } from "@/lib/languages";
import { SPEED } from "@/lib/limits";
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

type EditedLine = DubLine & Required<Pick<DubLine, "translatedText">>;

// Step 2: correct the lines, give each speaker a voice, and make the dub.
export function LinesStep({ script, workspaces, start, onBack }: LinesStepProps) {
  const t = useT();
  const engine = useEngine(workspaces, start);
  const [lines, setLines] = useState<EditedLine[]>(() => script.lines.map((line) => ({ translatedText: line.translation ? line.text : null, ...line })));
  // The chosen voice id of each speaker.
  const [voiceIds, setVoiceIds] = useState<Record<number, string>>({});
  const { run, isPending, problem } = useAction<string>(engine.choice.key, [lines, voiceIds]);
  const showNewAudio = useShowNewAudio();
  const translating = useAction<string[]>();
  // Lines that a linked computer wrote down are kept with its draft. All others are only on the page.
  const draftId = script.recording instanceof File ? null : script.recording.draftId;
  const autosave = useAutosave(
    lines,
    draftId === null ? null : (changed) => correctLinesAction({ id: draftId, lines: changed.map(({ start: _start, end: _end, ...line }) => line) }),
  );
  const [dubbedLines, setDubbedLines] = useState<EditedLine[] | null>(null);
  useAskBeforeLeaving(draftId === null && lines !== dubbedLines);
  const [firstProblem, setFirstProblem] = useState(script.translationProblem);

  const speakers = [...new Set(lines.map((line) => line.speaker))].sort((a, b) => a - b);
  const voiceIdOf = (speaker: number) => pickVoice(engine.voices, voiceIds[speaker] ?? start.voiceId)?.id ?? "";
  const emptyLines = lines.filter((line) => !line.translation.trim()).length;

  // Nothing to translate when the language stays the same or no API can do it.
  const translatorId = script.from === script.to ? null : script.translatorId;
  const needsTranslation = (line: EditedLine) => line.text.trim() !== "" && line.text !== line.translatedText;
  const isOutdated = (line: EditedLine) => translatorId !== null && needsTranslation(line);
  // Gone as soon as every line has its translation, also when the user wrote it.
  const translationProblem = lines.some(needsTranslation) ? (translating.problem?.message ?? firstProblem) : null;
  const outdated = lines.flatMap((line, index) => (isOutdated(line) ? [index] : []));

  const translate = (indexes: number[]) => {
    const texts = indexes.map((index) => lines[index]?.text ?? "");
    setFirstProblem(null);
    translating.run(
      () => translateLinesAction({ translatorId, from: script.from, to: script.to, texts }),
      ({ data }) =>
        setLines((current) =>
          current.map((line, index) => {
            const place = indexes.indexOf(index);
            return place === -1 ? line : { ...line, translation: data?.[place] ?? "", translatedText: texts[place] ?? null };
          }),
        ),
    );
  };

  const updateLine = (index: number, change: Partial<DubLine>) =>
    setLines((current) =>
      // What the user writes themselves counts as the translation of the text as it is now.
      current.map((line, i) => (i === index ? { ...line, ...change, ...(change.translation !== undefined && { translatedText: line.text }) } : line)),
    );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Holds the "keepsOriginal" checkbox.
    const form = new FormData(event.currentTarget);
    if (script.recording instanceof File) form.set("recording", script.recording);
    else form.set("draftId", script.recording.draftId);
    form.set("connectionId", engine.workspace?.connection.id ?? "");
    form.set("modelId", engine.model?.id ?? "");
    form.set("language", script.to);
    form.set("speed", String(SPEED.normal));
    form.set("lines", JSON.stringify(lines.map(({ start, translation, speaker }) => ({ start, translation, voiceId: voiceIdOf(speaker) }))));
    run(
      () => sendForm(makeDubAction, form),
      ({ data }) => {
        setDubbedLines(lines);
        showNewAudio(data);
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="mr-auto min-w-0 text-sm break-all text-muted-foreground">
          {t("{file}, {from} to {to}", { file: script.recording.name, from: t(languageLabel(script.from)), to: t(languageLabel(script.to)) })}
        </p>
        {draftId === null ? (
          <ConfirmDialog
            title={t("Use another recording?")}
            consequence={t("The lines below and everything you changed in them are gone then.")}
            label={t("Use another recording")}
            isDestructive
            onConfirm={onBack}
          >
            <Button type="button" variant="outline" disabled={isPending}>
              {t("Use another recording")}
            </Button>
          </ConfirmDialog>
        ) : (
          <Button type="button" variant="outline" disabled={isPending} onClick={onBack}>
            {t("Use another recording")}
          </Button>
        )}
      </div>
      {draftId !== null && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <p className="text-sm text-muted-foreground">{t("What you change here is saved by itself.")}</p>
          <AutosaveNote {...autosave} />
        </div>
      )}
      {script.readingProblem && <Message isError>{t(script.readingProblem)}</Message>}
      {translationProblem && (
        <Message isError>{t("{reason} You can translate the lines again, or write the translation yourself.", { reason: { text: translationProblem } })}</Message>
      )}
      {outdated.length > 1 && (
        <Button type="button" variant="outline" onClick={() => translate(outdated)} disabled={translating.isPending}>
          <Languages aria-hidden="true" />
          {translating.isPending ? t("Translating...") : t("Translate {count} lines", { count: outdated.length })}
        </Button>
      )}

      <ol className="space-y-3">
        {lines.map((line, index) => (
          <DubLineEditor
            key={index}
            number={index + 1}
            line={line}
            script={script}
            // One more than there are, so a speaker the API missed can be added.
            speakerCount={Math.max(...speakers) + 1}
            onChange={(change) => updateLine(index, change)}
            onTranslate={isOutdated(line) ? () => translate([index]) : undefined}
            isTranslating={translating.isPending}
          />
        ))}
      </ol>

      <div className="grid gap-5 sm:grid-cols-2">
        <ApiModelFields choice={engine.choice} hasComputer={engine.computer !== undefined} />
        {engine.model && speakers.map((speaker) => (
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
      {engine.workspace && !engine.model && <NoModelYet />}
      {engine.model && <ModelLanguageNote modelId={engine.model.id} language={script.to} />}
      {engine.workspace?.error && <Message isError>{t(engine.workspace.error)}</Message>}
      {engine.computer && <ComputerStatus computer={engine.computer} isChosen={engine.workspace?.computer !== undefined || translatorId === engine.computer.id} />}

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="keepsOriginal" className="mt-0.5 size-4 shrink-0 accent-primary" />
        {t("Keep the original sound quietly underneath. This also keeps its music, but you still hear the old voice a little.")}
      </label>

      {problem && <Message isError={problem.status === "error"}>{t(problem.message)}</Message>}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SubmitButton
          label={t("Make the dub")}
          pendingLabel={t(engine.workspace?.computer ? "Sending to your computer..." : "Dubbing...")}
          isPending={isPending}
          disabled={!engine.model || engine.voices.length === 0 || emptyLines === lines.length}
        />
        <p className="text-sm text-muted-foreground">
          {emptyLines === lines.length
            ? t("Write a translation first.")
            : emptyLines > 0
              ? t("{empty} of {total} lines are empty and stay silent.", { empty: emptyLines, total: lines.length })
              : t("Lines are spoken one by one, so a long recording takes a few minutes.")}
        </p>
      </div>
    </form>
  );
}
