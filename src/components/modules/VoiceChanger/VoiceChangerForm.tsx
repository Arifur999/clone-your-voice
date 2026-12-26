"use client";

import { useState, type FormEvent } from "react";
import { changeVoiceAction } from "@/app/_actions/tools.actions";
import { ApiModelFields } from "@/components/shared/ApiModelFields";
import { AudioSourceInput } from "@/components/shared/AudioSourceInput";
import { Field } from "@/components/shared/Field";
import { FileNote } from "@/components/shared/FileNote";
import { FilePlayer } from "@/components/shared/FilePlayer";
import { Message } from "@/components/shared/Message";
import { OptionSelect } from "@/components/shared/OptionSelect";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { VoiceSelect } from "@/components/shared/VoiceSelect";
import { useAction } from "@/hooks/useAction";
import { useApiChoice, type ApiOption } from "@/hooks/useApiChoice";
import { MAX_UPLOAD_BYTES } from "@/lib/limits";
import { sendForm } from "@/lib/sendForm";
import { pickVoice } from "@/lib/tts/pickStart";
import type { Workspace } from "@/types/tts.types";

const MAX_RECORDING_SECONDS = 300;

export function VoiceChangerForm({ changers, workspaces }: { changers: ApiOption[]; workspaces: Workspace[] }) {
  const changer = useApiChoice(changers);
  const [recording, setRecording] = useState<File | null>(null);
  const [speakerId, setSpeakerId] = useState("");
  const [voiceId, setVoiceId] = useState("");
  const { run, isPending, problem } = useAction();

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
    run(() => sendForm(changeVoiceAction, form));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium">Your recording</p>
        <AudioSourceInput label="Your recording" maxSeconds={MAX_RECORDING_SECONDS} onSelect={setRecording} />
        <FileNote file={recording} maxBytes={MAX_UPLOAD_BYTES} emptyText="Speech up to 50 MB. The words, the tone and the timing stay the same." />
        {recording && <FilePlayer file={recording} label="Your recording" />}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <OptionSelect
          id="speaker-api"
          label="Voices from"
          value={speaker?.connection.id ?? ""}
          options={workspaces.map(({ connection }) => ({ value: connection.id, label: connection.name }))}
          onChange={setSpeakerId}
        />
        <Field id="voice" label="New voice" hint={speaker && `${speaker.connection.name} speaks one short sentence in this voice first, as an example.`}>
          <VoiceSelect id="voice" voices={speaker?.voices ?? []} value={voice?.id ?? ""} onChange={setVoiceId} />
        </Field>
        <ApiModelFields choice={changer} />
      </div>
      {speaker?.error && <Message isError>{speaker.error}</Message>}
      {problem && <Message isError>{problem.message}</Message>}

      <SubmitButton label="Change voice" pendingLabel="Changing..." isPending={isPending} disabled={!recording || isTooBig || !voice} />
    </form>
  );
}
