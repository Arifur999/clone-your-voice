"use client";

import { Copy } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { transcribeAction } from "@/app/_actions/voice.actions";
import { AudioSourceInput } from "@/components/shared/AudioSourceInput";
import { Field } from "@/components/shared/Field";
import { FileNote } from "@/components/shared/FileNote";
import { useT } from "@/components/shared/Language";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { Message } from "@/components/shared/Message";
import { OptionSelect } from "@/components/shared/OptionSelect";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/useAction";
import { DEFAULT_LANGUAGE, type LanguageCode } from "@/lib/languages";
import { MAX_UPLOAD_BYTES } from "@/lib/limits";
import { sendForm } from "@/lib/sendForm";

const MAX_RECORDING_SECONDS = 600;

export function TranscribeForm({ apis }: { apis: { id: string; name: string }[] }) {
  const t = useT();
  const [connectionId, setConnectionId] = useState(apis[0]?.id ?? "");
  const [language, setLanguage] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [audio, setAudio] = useState<File | null>(null);
  const [text, setText] = useState("");
  const { run, isPending, problem } = useAction<string>(connectionId, [audio, language]);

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
      (result) => setText(result.data ?? ""),
    );
  };

  const copyText = () =>
    navigator.clipboard.writeText(text).then(
      () => toast.success(t("Text copied")),
      () => toast.error(t("The text could not be copied. Select it and copy it by hand.")),
    );

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("Audio")}</p>
          <AudioSourceInput label={t("Audio")} maxSeconds={MAX_RECORDING_SECONDS} onSelect={setAudio} />
          <FileNote file={audio} maxBytes={MAX_UPLOAD_BYTES} emptyText={t("Any audio file up to {megabytes} MB.", { megabytes: MAX_UPLOAD_BYTES / 1024 / 1024 })} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <OptionSelect id="transcribe-api" label={t("API")} value={connectionId} options={apis.map(({ id, name }) => ({ value: id, label: name }))} onChange={setConnectionId} />
          <LanguageSelect value={language} onChange={setLanguage} />
        </div>
        {problem && <Message isError>{t(problem.message)}</Message>}
        <SubmitButton label={t("Turn into text")} pendingLabel={t("Listening...")} isPending={isPending} disabled={!audio || isTooBig} />
      </form>

      {text && (
        <div className="space-y-3">
          <Field id="transcript" label={t("Text")}>
            <Textarea
              id="transcript"
              value={text}
              onChange={(event) => setText(event.target.value)}
              className="max-h-[60vh] min-h-32 text-base leading-relaxed md:text-base"
            />
          </Field>
          <Button type="button" variant="outline" onClick={copyText}>
            <Copy aria-hidden="true" />
            {t("Copy text")}
          </Button>
        </div>
      )}
    </div>
  );
}
