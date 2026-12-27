"use client";

import { Download, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { makeVersionAction } from "@/app/_actions/speech.actions";
import { EngineFields } from "@/components/modules/Speech/EngineFields";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { DownloadLink } from "@/components/shared/SavedAudio";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { VoiceSelect } from "@/components/shared/VoiceSelect";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/useAction";
import { useEngine } from "@/hooks/useEngine";
import { MAX_PARTS } from "@/lib/limits";
import { pickVoice, type EngineStart } from "@/lib/tts/pickStart";
import { isUnchanged, type WantedPart } from "@/lib/tts/version";
import type { EditableAudio, Workspace } from "@/types/tts.types";
import { PartRow } from "./PartRow";
import { usePartPlayer } from "./usePartPlayer";

type Row = WantedPart & { key: number };

// Changes audio that was made before, one part at a time.
export function EditForm({ audio, workspaces, start }: { audio: EditableAudio; workspaces: Workspace[]; start: EngineStart }) {
  const t = useT();
  const router = useRouter();
  const engine = useEngine(workspaces, start);
  const [rows, setRows] = useState(() => audio.parts.map(({ voiceId, text, isMade }, index): Row => ({ key: index, voiceId, text, old: isMade ? index : null, isAgain: false })));
  const [voiceId, setVoiceId] = useState(start.voiceId);
  const { run, isPending, problem } = useAction<string>(engine.choice.key, [rows, voiceId, engine.language, engine.speed]);
  const [isOpening, startOpening] = useTransition();
  const { playing, toggle, playerProps } = usePartPlayer(audio.parts);

  const isDialogue = audio.kind === "dialogue";
  const setup = { connectionId: engine.workspace?.connection.id ?? "", modelId: engine.model?.id ?? "", language: engine.language, speed: engine.speed };
  const wanted = rows.map((row) => (isDialogue ? row : { ...row, voiceId }));
  const canStay = (part: Row) => isUnchanged(audio, setup, part) && (isDialogue || wanted.every((other) => isUnchanged(audio, setup, other)));
  // A voice that was deleted meanwhile gives its parts to another one, and they are spoken again.
  // Only where nothing changes it is not needed any more.
  const parts = wanted.map((part) => (canStay(part) ? part : { ...part, voiceId: pickVoice(engine.voices, part.voiceId)?.id ?? "" }));
  const keeps = parts.map((part) => isUnchanged(audio, setup, part));
  const toSpeak = keeps.filter((isKept) => !isKept).length;
  const isDifferent = toSpeak > 0 || parts.length !== audio.parts.length;
  const hasEmpty = parts.some(({ text }) => !text.trim());
  const canSpeak = engine.model !== undefined && engine.voices.length > 0;
  const missing = audio.parts.filter(({ isMade }) => !isMade).length;

  const changeRow = (key: number, change: Partial<Row>) => setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));
  const addRow = () =>
    setRows((current) => [...current, { key: Math.max(...current.map(({ key }) => key)) + 1, voiceId: current.at(-1)?.voiceId ?? "", text: "", old: null, isAgain: false }]);

  // Not when the user went to another page meanwhile.
  const openVersion = (id: string) => {
    if (window.location.pathname === `/edit/${audio.id}`) startOpening(() => router.push(`/edit/${id}`));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    run(
      () => makeVersionAction({ ...setup, id: audio.id, parts: parts.map(({ voiceId, text, old, isAgain }) => ({ voiceId, text, old, isAgain })) }),
      // A linked computer needs a while. Its audio appears below.
      ({ data }) => data && openVersion(data),
      // The rest is made from there, and nothing that is finished is spoken a second time.
      ({ data, message }) => {
        toast.warning(t(message), { duration: 15_000 });
        if (data) openVersion(data);
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-center gap-2">
        <audio {...playerProps} controls preload="metadata" src={`/api/audio/${audio.id}`} className="h-10 min-w-0 flex-1" aria-label={t("The audio as it is now")} />
        <DownloadLink href={`/api/audio/${audio.id}`} label={t("Download MP3")}>
          <Download aria-hidden="true" />
        </DownloadLink>
      </div>
      {missing > 0 && <Message>{t("{count} of {total} parts are not in this audio yet. Press “Make the new version” to make them. The others are not spoken again.", { count: missing, total: audio.parts.length })}</Message>}
      {audio.setup.language === null && <Message>{t("This audio is from before the app remembered the language and the speed. Check both below before you make a new version.")}</Message>}

      <ol className="space-y-3">
        {parts.map(({ key, ...part }, index) => (
          <PartRow
            key={key}
            number={index + 1}
            part={part}
            isKept={keeps[index] ?? false}
            isPlaying={part.old !== null && playing === part.old}
            onPlay={part.old === null ? undefined : () => toggle(part.old!)}
            onChange={(change) => changeRow(key, change)}
            onRemove={parts.length > 1 ? () => setRows((current) => current.filter((row) => row.key !== key)) : undefined}
          >
            {isDialogue && (
              <div className="max-w-64">
                <VoiceSelect label={t("Voice of part {number}", { number: index + 1 })} voices={engine.voices} value={part.voiceId} onChange={(id) => changeRow(key, { voiceId: id })} />
              </div>
            )}
          </PartRow>
        ))}
      </ol>
      <Button type="button" variant="outline" onClick={addRow} disabled={parts.length >= MAX_PARTS}>
        <Plus aria-hidden="true" />
        {t("Add a part")}
      </Button>

      {!isDialogue && (
        <Field id="voice" label={t("Voice")}>
          <VoiceSelect id="voice" voices={engine.voices} value={parts[0]?.voiceId ?? ""} onChange={setVoiceId} />
        </Field>
      )}
      <EngineFields engine={engine} />

      {problem && <Message isError={problem.status === "error"}>{t(problem.message)}</Message>}

      <div className="space-y-2">
        <SubmitButton
          label={t("Make the new version")}
          pendingLabel={t("Generating...")}
          isPending={isPending || isOpening}
          disabled={!isDifferent || hasEmpty || (toSpeak > 0 && !canSpeak)}
        />
        <p className="text-sm text-muted-foreground" role="status">
          {hasEmpty
            ? t("A part has no text. Write something there, or remove the part.")
            : isDifferent
              ? t("{count} of {total} parts will be spoken. The old audio stays.", { count: toSpeak, total: parts.length })
              : t("Change a text first, or press “Speak again” at a part that does not sound right.")}
        </p>
      </div>
    </form>
  );
}
