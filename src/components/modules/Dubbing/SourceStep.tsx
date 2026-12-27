"use client";

import { useState, type FormEvent } from "react";
import { readLinesAction } from "@/app/_actions/dub.actions";
import { AudioSourceInput } from "@/components/shared/AudioSourceInput";
import { ComputerStatus } from "@/components/shared/ComputerStatus";
import { FileNote } from "@/components/shared/FileNote";
import { FilePlayer } from "@/components/shared/FilePlayer";
import { useT } from "@/components/shared/Language";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { useLinkedComputer } from "@/components/shared/LinkedComputer";
import { Message } from "@/components/shared/Message";
import { OptionSelect } from "@/components/shared/OptionSelect";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { useAction } from "@/hooks/useAction";
import { DEFAULT_LANGUAGE, type LanguageCode } from "@/lib/languages";
import { MAX_DUB_SECONDS, MAX_VIDEO_BYTES } from "@/lib/limits";
import { sendForm } from "@/lib/sendForm";
import type { DubDraft } from "@/types/tts.types";

export interface DubScript extends Omit<DubDraft, "recording"> {
  // A file that was chosen here, or one that the linked computer has read.
  recording: File | DubDraft["recording"];
}

interface ApiName {
  id: string;
  name: string;
}

interface SourceStepProps {
  transcribers: ApiName[];
  translators: ApiName[];
  onRead: (script: DubScript) => void;
}

const BY_HAND = "by-hand";
const toOptions = (apis: ApiName[]) => apis.map(({ id, name }) => ({ value: id, label: name }));

// Step 1: what is said in the recording, and what it means in the other language.
export function SourceStep({ transcribers, translators, onRead }: SourceStepProps) {
  const t = useT();
  const [recording, setRecording] = useState<File | null>(null);
  const [from, setFrom] = useState<LanguageCode>("en");
  const [to, setTo] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [transcriberId, setTranscriberId] = useState(transcribers[0]?.id ?? "");
  const [translatorId, setTranslatorId] = useState(translators[0]?.id ?? BY_HAND);
  const { run, isPending, problem } = useAction<Pick<DubScript, "lines" | "translationProblem">>(`${transcriberId} ${translatorId}`, [recording, from, to]);

  const computer = useLinkedComputer();

  const isTooBig = recording !== null && recording.size > MAX_VIDEO_BYTES;
  const isSameLanguage = from === to;
  const isListener = computer?.id === transcriberId;
  const cannotListen = isListener && !computer.canListen;
  const isTranslator = computer?.id === translatorId && !isSameLanguage;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!recording) return;
    const form = new FormData();
    form.set("recording", recording);
    form.set("from", from);
    form.set("to", to);
    form.set("transcriberId", transcriberId);
    if (!isSameLanguage && translatorId !== BY_HAND) form.set("translatorId", translatorId);
    run(
      () => sendForm(readLinesAction, form),
      ({ data }) =>
        // A computer reads it later. It is on its way there, and nobody wants it twice.
        data ? onRead({ recording, from, to, translatorId: translatorId === BY_HAND ? null : translatorId, readingProblem: null, ...data }) : setRecording(null),
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium">{t("Video or audio")}</p>
        <AudioSourceInput label={t("Video or audio")} accept="video/*,audio/*" maxSeconds={MAX_DUB_SECONDS} onSelect={setRecording} />
        <FileNote
          file={recording}
          maxBytes={MAX_VIDEO_BYTES}
          emptyText={t("Up to {minutes} minutes and {megabytes} MB. A video comes back as a video with the new voice.", {
            minutes: MAX_DUB_SECONDS / 60,
            megabytes: MAX_VIDEO_BYTES / 1024 / 1024,
          })}
        />
        {recording && <FilePlayer file={recording} label={t("Your recording")} />}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <LanguageSelect id="from" label={t("Spoken language")} value={from} onChange={setFrom} />
        <LanguageSelect id="to" label={t("New language")} value={to} onChange={setTo} />
        <OptionSelect id="transcriber" label={t("Speech to text")} value={transcriberId} options={toOptions(transcribers)} onChange={setTranscriberId} />
        {!isSameLanguage && (
          <OptionSelect
            id="translator"
            label={t("Translation")}
            value={translatorId}
            options={[...toOptions(translators), { value: BY_HAND, label: t("I will write it myself") }]}
            onChange={setTranslatorId}
          />
        )}
      </div>
      {isSameLanguage && <p className="text-sm text-muted-foreground">{t("The language stays the same, so only the voice changes.")}</p>}
      {!isSameLanguage && translators.length === 0 && (
        <p className="text-sm text-muted-foreground">{t("Add Google Gemini in API settings to have the lines translated for you.")}</p>
      )}
      {isTranslator && (
        <p className="text-sm text-muted-foreground">
          {t("Your computer translates for free. The first time it downloads a language pack for it, about 70 to 200 MB. It translates simply, so check the lines.")}
        </p>
      )}
      {computer && (
        <ComputerStatus
          computer={computer}
          isChosen={isListener || isTranslator}
          listensFor={isListener ? "This needs a speech-to-text model on your computer." : null}
        />
      )}
      {problem && <Message isError>{t(problem.message)}</Message>}

      <SubmitButton
        label={t("Read the recording")}
        pendingLabel={t(isListener ? "Sending to your computer..." : "Listening...")}
        isPending={isPending}
        disabled={!recording || isTooBig || cannotListen}
      />
    </form>
  );
}
