"use client";

import { useState, type FormEvent } from "react";
import { changeVoiceAction } from "@/app/_actions/tools.actions";
import { ApiModelFields } from "@/components/shared/ApiModelFields";
import { AudioSourceInput } from "@/components/shared/AudioSourceInput";
import { Field } from "@/components/shared/Field";
import { FileNote } from "@/components/shared/FileNote";
import { FilePlayer } from "@/components/shared/FilePlayer";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { OptionSelect } from "@/components/shared/OptionSelect";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { VoiceSelect } from "@/components/shared/VoiceSelect";
import { useAction } from "@/hooks/useAction";
import { useApiChoice, type ApiOption } from "@/hooks/useApiChoice";
import { useShowNewAudio } from "@/hooks/useShowNewAudio";
import { MAX_UPLOAD_BYTES } from "@/lib/limits";
import { sendForm } from "@/lib/sendForm";
import { pickVoice } from "@/lib/tts/pickStart";
import type { Workspace } from "@/types/tts.types";

const MAX_RECORDING_SECONDS = 300;

export function VoiceChangerForm({ changers, workspaces }: { changers: ApiOption[]; workspaces: Workspace[] }) {
  const t = useT();
  const changer = useApiChoice(changers);
  const [recording, setRecording] = useState<File | null>(null);
  const [speakerId, setSpeakerId] = useState("");
  const [voiceId, setVoiceId] = useState("");
  const { run, isPending, problem } = useAction<string>(`${changer.key} ${speakerId}`, [recording, voiceId]);
  const showNewAudio = useShowNewAudio();

  const speaker = workspaces.find(({ connection }) => connection.id === speakerId) ?? workspaces[0];
  const voice = pickVoice(speaker?.voices ?? [], voiceId);
  const isTooBig = recording !== null && recording.size > MAX_UPLOAD_BYTES;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!recording) return;
    const form = new FormData();
    form.set("recording", recording);
    form.set("toolId", changer.api?.id ?? "");
    form.set("toolModelId", changer.model?.id ?? "");
    form.set("connectionId", speaker?.connection.id ?? "");
    form.set("modelId", speaker?.models[0]?.id ?? "");
    form.set("voiceId", voice?.id ?? "");
    run(
      () => sendForm(changeVoiceAction, form),
      ({ data }) => showNewAudio(data),
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium">{t("Your recording")}</p>
        <AudioSourceInput label={t("Your recording")} maxSeconds={MAX_RECORDING_SECONDS} onSelect={setRecording} />
        <FileNote file={recording} maxBytes={MAX_UPLOAD_BYTES} emptyText={t("Speech up to {megabytes} MB. The words, the tone and the timing stay the same.", { megabytes: MAX_UPLOAD_BYTES / 1024 / 1024 })} />
        {recording && <FilePlayer file={recording} label={t("Your recording")} />}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <OptionSelect
          id="speaker-api"
          label={t("Voices from")}
          value={speaker?.connection.id ?? ""}
          options={workspaces.map(({ connection }) => ({ value: connection.id, label: connection.name }))}
          onChange={setSpeakerId}
        />
        <Field id="voice" label={t("New voice")} hint={speaker && t("{api} speaks one short sentence in this voice first, as an example.", { api: speaker.connection.name })}>
          <VoiceSelect id="voice" voices={speaker?.voices ?? []} value={voice?.id ?? ""} onChange={setVoiceId} />
        </Field>
        <ApiModelFields choice={changer} />
      </div>
      {speaker?.error && <Message isError>{t(speaker.error)}</Message>}
      {problem && <Message isError>{t(problem.message)}</Message>}

      <SubmitButton label={t("Change voice")} pendingLabel={t("Changing...")} isPending={isPending} disabled={!recording || isTooBig || !voice} />
    </form>
  );
}
