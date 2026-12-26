"use client";

import { useState, type FormEvent } from "react";
import { generateAudioAction } from "@/app/_actions/speech.actions";
import { Field } from "@/components/shared/Field";
import { Message } from "@/components/shared/Message";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/useAction";
import { MAX_TEXT_LENGTH, PIECE_LENGTH } from "@/lib/limits";
import { pickVoice, type EngineStart } from "@/lib/tts/pickStart";
import type { Workspace } from "@/types/tts.types";
import { EngineFields } from "./EngineFields";
import { useEngine } from "@/hooks/useEngine";
import { VoiceSample } from "@/components/shared/VoiceSample";
import { VoiceSelect } from "@/components/shared/VoiceSelect";

export function SpeechForm({ workspaces, start }: { workspaces: Workspace[]; start: EngineStart }) {
  const engine = useEngine(workspaces, start);
  const [text, setText] = useState("");
  const [voiceId, setVoiceId] = useState(start.voiceId);
  const { run, isPending, problem } = useAction();

  const voice = pickVoice(engine.voices, voiceId);
  const length = text.trim().length;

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
      <Field id="text" label="Text" hint={`${length.toLocaleString("en")} / ${MAX_TEXT_LENGTH.toLocaleString("en")} characters`}>
        <Textarea
          id="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_TEXT_LENGTH}
          placeholder="এখানে বাংলা বা English লিখুন..."
          className="max-h-[60vh] min-h-44 text-base leading-relaxed md:text-base"
        />
      </Field>

      <EngineFields engine={engine}>
        <Field id="voice" label="Voice">
          <div className="flex gap-2">
            <VoiceSelect id="voice" voices={engine.voices} value={voice?.id ?? ""} onChange={setVoiceId} />
            {voice?.previewUrl && <VoiceSample key={voice.id} url={voice.previewUrl} />}
          </div>
        </Field>
      </EngineFields>

      {problem && <Message isError={problem.status === "error"}>{problem.message}</Message>}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SubmitButton label="Generate audio" pendingLabel="Generating..." isPending={isPending} disabled={!voice} />
        {length > PIECE_LENGTH && (
          <p className="text-sm text-muted-foreground">Long text is made in parts and joined, so it can take a few minutes.</p>
        )}
      </div>
    </form>
  );
}
