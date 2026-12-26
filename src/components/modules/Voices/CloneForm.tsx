"use client";

import { useState, type FormEvent } from "react";
import { generateAudioAction } from "@/app/_actions/speech.actions";
import { cloneVoiceAction } from "@/app/_actions/voice.actions";
import { EngineFields } from "@/components/modules/Speech/EngineFields";
import { AudioSourceInput } from "@/components/shared/AudioSourceInput";
import { Field } from "@/components/shared/Field";
import { FilePlayer } from "@/components/shared/FilePlayer";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { SpokenTextField } from "@/components/shared/SpokenTextField";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/useAction";
import { useEngine } from "@/hooks/useEngine";
import type { PreparedClip } from "@/lib/audio/prepareClip";
import { PROVIDERS } from "@/lib/providers/catalog";
import { sendForm } from "@/lib/sendForm";
import type { EngineStart } from "@/lib/tts/pickStart";
import type { ActionResult, ClonedVoice, Workspace } from "@/types/tts.types";
import { ReadAloud } from "./ReadAloud";
import { SampleField } from "./SampleField";

const MAX_CONSENT_SECONDS = 30;

// A sample and a text in, the text in that voice out.
export function CloneForm({ workspaces, start }: { workspaces: Workspace[]; start: EngineStart }) {
  const t = useT();
  const engine = useEngine(workspaces, start);
  const [clip, setClip] = useState<PreparedClip | null>(null);
  const [consentClip, setConsentClip] = useState<File | null>(null);
  const [clone, setClone] = useState<ClonedVoice | null>(null);
  const [text, setText] = useState("");
  const { run, isPending, problem } = useAction();

  const api = engine.workspace?.connection;
  if (!api) return null;

  const { consentSentence, cloneNote } = PROVIDERS[api.provider];
  const sentence = consentSentence?.[engine.language];
  const hasText = text.trim() !== "";
  // A sample is cloned once for each API. After that, only new text is sent.
  const voice = clone?.connectionId === api.id ? clone : null;
  const isSampleReady = clip !== null && !clip.isTooShort && (!sentence || consentClip !== null);

  const handleSample = (sample: PreparedClip | null) => {
    setClip(sample);
    setConsentClip(null);
    setClone(null);
  };

  const speak = (voiceId: string) =>
    generateAudioAction({
      kind: "speech",
      connectionId: api.id,
      modelId: engine.model?.id,
      language: engine.language,
      speed: engine.speed,
      lines: [{ voiceId, text }],
    });

  const cloneAndSpeak = async (form: FormData): Promise<ActionResult> => {
    const { data, status, message } = await sendForm(cloneVoiceAction, form);
    if (!data) return { status, message };
    // Kept even when speaking fails, so the next try does not clone again.
    setClone(data);
    return hasText && data.isReady ? speak(data.id) : { status, message };
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (voice) return run(() => speak(voice.id));

    const form = new FormData(event.currentTarget);
    form.set("connectionId", api.id);
    form.set("language", engine.language);
    if (clip) form.set("clip", clip.file);
    if (sentence && consentClip) form.set("consentClip", consentClip);
    run(() => cloneAndSpeak(form));
  };

  const cloneLabel = hasText ? "Clone and generate audio" : "Clone voice";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <SampleField clip={clip} onChange={handleSample} />
      {voice && (
        <Message>
          {voice.isReady
            ? t("This sample is saved as {name}. Change the text as often as you like, it is not cloned again.", { name: voice.name })
            : t("{name} is being prepared. Generate the audio in a minute.", { name: voice.name })}
        </Message>
      )}

      <SpokenTextField value={text} onChange={setText} />

      <EngineFields engine={engine}>
        {!voice && (
          <Field id="name" label={t("Voice name")}>
            <Input id="name" name="name" defaultValue={t("My voice")} maxLength={60} autoComplete="off" />
          </Field>
        )}
      </EngineFields>

      {!voice && cloneNote && <Message>{t(cloneNote)}</Message>}

      {!voice && sentence && (
        <div className="space-y-3">
          <div className="space-y-2">
            <p className="text-sm font-medium">{t("Consent recording")}</p>
            <p className="text-sm text-muted-foreground">
              {t("{api} only clones a voice after the same person reads this sentence aloud, word for word. It uses the first 30 seconds of the sample.", {
                api: api.name,
              })}
            </p>
          </div>
          <ReadAloud text={sentence} language={engine.language} />
          <AudioSourceInput label={t("Consent recording")} maxSeconds={MAX_CONSENT_SECONDS} onSelect={setConsentClip} />
          {consentClip && <FilePlayer file={consentClip} label={t("Your consent recording")} />}
        </div>
      )}

      {!voice && (
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="hasConsent" className="mt-0.5 size-4 shrink-0 accent-primary" />
          {t("This is my own voice, or this person clearly agreed to have it cloned.")}
        </label>
      )}

      {problem && <Message isError={problem.status === "error"}>{t(problem.message)}</Message>}

      <SubmitButton
        label={t(voice ? "Generate audio" : cloneLabel)}
        pendingLabel={t(voice ? "Generating..." : "Cloning...")}
        isPending={isPending}
        disabled={!voice && !isSampleReady}
      />
    </form>
  );
}
