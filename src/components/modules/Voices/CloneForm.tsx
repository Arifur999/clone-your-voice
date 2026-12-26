"use client";

import { useState, type FormEvent } from "react";
import { cloneVoiceAction } from "@/app/_actions/voice.actions";
import { AudioSourceInput } from "@/components/shared/AudioSourceInput";
import { Field } from "@/components/shared/Field";
import { FilePlayer } from "@/components/shared/FilePlayer";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { Message } from "@/components/shared/Message";
import { OptionSelect } from "@/components/shared/OptionSelect";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/useAction";
import { prepareClip, type PreparedClip } from "@/lib/audio/prepareClip";
import { DEFAULT_LANGUAGE, type LanguageCode } from "@/lib/languages";
import { CLIP_SECONDS } from "@/lib/limits";
import { sendForm } from "@/lib/sendForm";
import { PROVIDERS } from "@/lib/providers/catalog";
import type { PublicConnection } from "@/types/tts.types";

const MAX_CONSENT_SECONDS = 30;

// About 40 seconds aloud, with a question and an exclamation so the clone learns both.
const READING_SCRIPT =
  "আজ সকালে ঘুম থেকে উঠে দেখি আকাশটা বেশ মেঘলা। ভাবলাম, এক কাপ গরম চা হাতে বারান্দায় একটু বসি। রাস্তায় তখন মানুষের ভিড় বাড়ছে, কেউ অফিসে যাচ্ছে, কেউ বাজারে। পাশের বাসার ছোট ছেলেটা জিজ্ঞেস করল, আজ কি বৃষ্টি হবে? আমি হেসে বললাম, হতেও পারে! ছাতাটা সঙ্গে রেখো। দিনের শুরুটা এমন শান্ত হলে মনটাও ভালো থাকে, কাজেও মন বসে। তারপর ল্যাপটপ খুলে নতুন একটা প্রজেক্ট শুরু করলাম।";

function ReadAloud({ title, text, language }: { title: string; text: string; language: LanguageCode }) {
  return (
    <figure className="space-y-2 rounded-lg border bg-muted p-4">
      <figcaption className="text-sm text-muted-foreground">{title}</figcaption>
      <p lang={language} dir="auto" className="text-lg leading-loose">
        {text}
      </p>
    </figure>
  );
}

function ClipPreview({ clip }: { clip: PreparedClip }) {
  return (
    <div className="space-y-2">
      <FilePlayer file={clip.file} label="Your clip" />
      <p className="text-sm text-muted-foreground tabular-nums">
        {Math.round(clip.seconds)} seconds
        {clip.wasTrimmed && `, cut to the first ${CLIP_SECONDS.max / 60} minutes`}
      </p>
      {clip.isTooShort && <Message isError>This is too short. A clone needs at least {CLIP_SECONDS.min} seconds of speech.</Message>}
      {clip.warnings.map((warning) => (
        <Message key={warning}>{warning}</Message>
      ))}
    </div>
  );
}

export function CloneForm({ apis }: { apis: PublicConnection[] }) {
  const [connectionId, setConnectionId] = useState(apis[0]?.id ?? "");
  const [language, setLanguage] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [clip, setClip] = useState<PreparedClip | null>(null);
  const [clipError, setClipError] = useState<string | null>(null);
  const [consentClip, setConsentClip] = useState<File | null>(null);
  const { run, isPending, problem } = useAction();

  const api = apis.find(({ id }) => id === connectionId) ?? apis[0];
  const consentSentence = api && PROVIDERS[api.provider].consentSentence?.[language];

  const handleAudio = async (audio: File) => {
    setClipError(null);
    try {
      setClip(await prepareClip(audio));
    } catch {
      setClip(null);
      setClipError("This file has no sound the browser can read. Try an MP3, WAV or M4A.");
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    form.set("connectionId", api?.id ?? "");
    form.set("language", language);
    if (clip) form.set("clip", clip.file);
    if (consentSentence && consentClip) form.set("consentClip", consentClip);
    run(
      () => sendForm(cloneVoiceAction, form),
      () => {
        formElement.reset();
        setClip(null);
        setConsentClip(null);
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium">Voice clip</p>
        <p className="text-sm text-muted-foreground">
          30 to 60 seconds of one person speaking, in a quiet room, about 20 cm from the mic. The clone copies the tone you use.
        </p>
        <ReadAloud title="Read this aloud when you record" text={READING_SCRIPT} language="bn" />
        <AudioSourceInput label="Voice clip" maxSeconds={CLIP_SECONDS.max} onSelect={handleAudio} />
        {clipError && <Message isError>{clipError}</Message>}
        {clip && <ClipPreview clip={clip} />}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" label="Voice name">
          <Input id="name" name="name" maxLength={60} autoComplete="off" />
        </Field>
        <OptionSelect id="clone-api" label="API" value={api?.id ?? ""} options={apis.map(({ id, name }) => ({ value: id, label: name }))} onChange={setConnectionId} />
        <LanguageSelect value={language} onChange={setLanguage} />
      </div>

      {consentSentence && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Consent recording</p>
          <p className="text-sm text-muted-foreground">
            {api.name} only clones a voice after the same person reads this sentence aloud, word for word. It uses the first 30 seconds of the voice clip.
          </p>
          <ReadAloud title="Read this sentence aloud" text={consentSentence} language={language} />
          <AudioSourceInput label="Consent recording" maxSeconds={MAX_CONSENT_SECONDS} onSelect={setConsentClip} />
          {consentClip && <FilePlayer file={consentClip} label="Your consent recording" />}
        </div>
      )}

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="hasConsent" className="mt-0.5 size-4 shrink-0 accent-primary" />
        This is my own voice, or this person clearly agreed to have it cloned.
      </label>

      {problem && <Message isError>{problem.message}</Message>}

      <SubmitButton label="Clone voice" pendingLabel="Cloning..." isPending={isPending} disabled={!clip || clip.isTooShort || (consentSentence !== undefined && !consentClip)} />
    </form>
  );
}
