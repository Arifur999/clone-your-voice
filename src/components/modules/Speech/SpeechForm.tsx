"use client";

import { useState, type FormEvent } from "react";
import { generateAudioAction } from "@/app/_actions/speech.actions";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { SpokenTextField } from "@/components/shared/SpokenTextField";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { useAction } from "@/hooks/useAction";
import { pickVoice, type EngineStart } from "@/lib/tts/pickStart";
import type { Workspace } from "@/types/tts.types";
import { EngineFields } from "./EngineFields";
import { useEngine } from "@/hooks/useEngine";
import { VoiceSample } from "@/components/shared/VoiceSample";
import { VoiceSelect } from "@/components/shared/VoiceSelect";

export function SpeechForm({ workspaces, start }: { workspaces: Workspace[]; start: EngineStart }) {
  const t = useT();
  const engine = useEngine(workspaces, start);
  const [text, setText] = useState("");
  const [voiceId, setVoiceId] = useState(start.voiceId);
  const { run, isPending, problem } = useAction();

  const voice = pickVoice(engine.voices, voiceId);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    run(() =>
      generateAudioAction({
        kind: "speech",
        connectionId: engine.workspace?.connection.id,
        modelId: engine.model?.id,
        language: engine.language,
        speed: engine.speed,
        lines: [{ voiceId: voice?.id ?? "", text }],
      }),
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <SpokenTextField value={text} onChange={setText} />

      <EngineFields engine={engine}>
        <Field id="voice" label={t("Voice")}>
          <div className="flex gap-2">
            <VoiceSelect id="voice" voices={engine.voices} value={voice?.id ?? ""} onChange={setVoiceId} />
            {voice?.previewUrl && <VoiceSample key={voice.id} url={voice.previewUrl} />}
          </div>
        </Field>
      </EngineFields>

      {problem && <Message isError={problem.status === "error"}>{t(problem.message)}</Message>}

      <SubmitButton label={t("Generate audio")} pendingLabel={t("Generating...")} isPending={isPending} disabled={!voice} />
    </form>
  );
}
