"use client";

import { useState, type FormEvent } from "react";
import { readLinesAction } from "@/app/_actions/dub.actions";
import { AudioSourceInput } from "@/components/shared/AudioSourceInput";
import { FileNote } from "@/components/shared/FileNote";
import { FilePlayer } from "@/components/shared/FilePlayer";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { Message } from "@/components/shared/Message";
import { OptionSelect } from "@/components/shared/OptionSelect";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { useAction } from "@/hooks/useAction";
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
  lines: DubLine[];
  translationProblem: string | null;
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
  const [recording, setRecording] = useState<File | null>(null);
  const [from, setFrom] = useState<LanguageCode>("en");
  const [to, setTo] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [transcriberId, setTranscriberId] = useState(transcribers[0]?.id ?? "");
  const [translatorId, setTranslatorId] = useState(translators[0]?.id ?? BY_HAND);
  const { run, isPending, problem } = useAction<Pick<DubScript, "lines" | "translationProblem">>();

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
      ({ data }) => data && onRead({ recording, from, to, ...data }),
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium">Video or audio</p>
        <AudioSourceInput label="Video or audio" accept="video/*,audio/*" maxSeconds={MAX_DUB_SECONDS} onSelect={setRecording} />
        <FileNote
          file={recording}
          maxBytes={MAX_VIDEO_BYTES}
          emptyText={`Up to ${MAX_DUB_SECONDS / 60} minutes and ${MAX_VIDEO_BYTES / 1024 / 1024} MB. A video comes back as a video with the new voice.`}
        />
        {recording && <FilePlayer file={recording} label="Your recording" />}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <LanguageSelect id="from" label="Spoken language" value={from} onChange={setFrom} />
        <LanguageSelect id="to" label="New language" value={to} onChange={setTo} />
        <OptionSelect id="transcriber" label="Speech to text" value={transcriberId} options={toOptions(transcribers)} onChange={setTranscriberId} />
        {!isSameLanguage && (
          <OptionSelect
            id="translator"
            label="Translation"
            value={translatorId}
            options={[...toOptions(translators), { value: BY_HAND, label: "I will write it myself" }]}
            onChange={setTranslatorId}
          />
        )}
      </div>
      {isSameLanguage && <p className="text-sm text-muted-foreground">The language stays the same, so only the voice changes.</p>}
      {!isSameLanguage && translators.length === 0 && (
        <p className="text-sm text-muted-foreground">Add Google Gemini in API settings to have the lines translated for you.</p>
      )}
      {problem && <Message isError>{problem.message}</Message>}

      <SubmitButton label="Read the recording" pendingLabel="Listening..." isPending={isPending} disabled={!recording || isTooBig} />
    </form>
  );
}
