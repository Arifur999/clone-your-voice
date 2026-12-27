"use client";

import { useState, type FormEvent } from "react";
import { readLinesAction } from "@/app/_actions/dub.actions";
import { AudioSourceInput } from "@/components/shared/AudioSourceInput";
import { FileNote } from "@/components/shared/FileNote";
import { FilePlayer } from "@/components/shared/FilePlayer";
import { useT } from "@/components/shared/Language";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { Message } from "@/components/shared/Message";
import { OptionSelect } from "@/components/shared/OptionSelect";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { useAction } from "@/hooks/useAction";
import type { AppText } from "@/lib/i18n/text";
import { DEFAULT_LANGUAGE, type LanguageCode } from "@/lib/languages";
import { MAX_DUB_SECONDS, MAX_VIDEO_BYTES } from "@/lib/limits";
import { sendForm } from "@/lib/sendForm";
import type { DubLine } from "@/types/tts.types";

export interface DubSource {
  recording: File;
  from: LanguageCode;
  to: LanguageCode;
}

export interface DubScript extends DubSource {
  // For translating corrected lines again. Null when no API can translate.
  translatorId: string | null;
  lines: DubLine[];
  translationProblem: AppText | null;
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

  const isTooBig = recording !== null && recording.size > MAX_VIDEO_BYTES;
  const isSameLanguage = from === to;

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
      ({ data }) => data && onRead({ recording, from, to, translatorId: translatorId === BY_HAND ? (translators[0]?.id ?? null) : translatorId, ...data }),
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
      {problem && <Message isError>{t(problem.message)}</Message>}

      <SubmitButton label={t("Read the recording")} pendingLabel={t("Listening...")} isPending={isPending} disabled={!recording || isTooBig} />
    </form>
  );
}
