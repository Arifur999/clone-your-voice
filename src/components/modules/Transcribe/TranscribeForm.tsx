"use client";

import { useState, type FormEvent } from "react";
import { transcribeAction } from "@/app/_actions/voice.actions";
import { AudioSourceInput } from "@/components/shared/AudioSourceInput";
import { ComputerStatus } from "@/components/shared/ComputerStatus";
import { FileNote } from "@/components/shared/FileNote";
import { useT } from "@/components/shared/Language";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { useLinkedComputer } from "@/components/shared/LinkedComputer";
import { Message } from "@/components/shared/Message";
import { OptionSelect } from "@/components/shared/OptionSelect";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { useAction } from "@/hooks/useAction";
import { DEFAULT_LANGUAGE, type LanguageCode } from "@/lib/languages";
import { MAX_LISTENING_SECONDS, MAX_UPLOAD_BYTES } from "@/lib/limits";
import { sendForm } from "@/lib/sendForm";
import { HeardText } from "./HeardText";

const MAX_RECORDING_SECONDS = 600;

export function TranscribeForm({ apis }: { apis: { id: string; name: string }[] }) {
  const t = useT();
  const [connectionId, setConnectionId] = useState(apis[0]?.id ?? "");
  const [language, setLanguage] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [audio, setAudio] = useState<File | null>(null);
  const [text, setText] = useState("");
  const { run, isPending, problem } = useAction<string>(connectionId, [audio, language]);
  const computer = useLinkedComputer();
  const isOnComputer = computer?.id === connectionId;

  const cannotListen = isOnComputer && !computer.canListen;
  const isTooBig = audio !== null && audio.size > MAX_UPLOAD_BYTES;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!audio) return;
    const form = new FormData();
    form.set("connectionId", connectionId);
    form.set("language", language);
    form.set("audio", audio);
    run(
      () => sendForm(transcribeAction, form),
      (result) => {
        setText(result.data ?? "");
        // It is on its way, and nobody wants it twice.
        if (isOnComputer) setAudio(null);
      },
    );
  };

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("Audio")}</p>
          <AudioSourceInput label={t("Audio")} maxSeconds={MAX_RECORDING_SECONDS} onSelect={setAudio} />
          <FileNote file={audio} maxBytes={MAX_UPLOAD_BYTES} emptyText={t("Any audio file up to {megabytes} MB.", { megabytes: MAX_UPLOAD_BYTES / 1024 / 1024 })} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <OptionSelect id="transcribe-api" label={t(computer ? "Computer or API" : "API")} value={connectionId} options={apis.map(({ id, name }) => ({ value: id, label: name }))} onChange={setConnectionId} />
          <LanguageSelect value={language} onChange={setLanguage} />
        </div>
        {isOnComputer && (
          <p className="text-sm text-muted-foreground">
            {t("Your computer does this for free, up to {minutes} minutes at once. It goes on when you close this page.", { minutes: MAX_LISTENING_SECONDS / 60 })}
          </p>
        )}
        {computer && <ComputerStatus computer={computer} isChosen={isOnComputer} listensFor="This needs a speech-to-text model on your computer." />}
        {problem && <Message isError>{t(problem.message)}</Message>}
        <SubmitButton label={t("Turn into text")} pendingLabel={t(isOnComputer ? "Sending to your computer..." : "Listening...")} isPending={isPending} disabled={!audio || isTooBig || cannotListen} />
      </form>

      {/* Another text begins again with what was heard. */}
      {text && <HeardText key={text} id="transcript" label={t("Text")} given={text} />}
    </div>
  );
}
