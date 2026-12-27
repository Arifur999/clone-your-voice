"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { generateAudioAction } from "@/app/_actions/speech.actions";
import { cloneOnComputerAction, cloneVoiceAction } from "@/app/_actions/voice.actions";
import { EngineFields } from "@/components/modules/Speech/EngineFields";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { SpokenTextField } from "@/components/shared/SpokenTextField";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { useAction } from "@/hooks/useAction";
import { useEngine } from "@/hooks/useEngine";
import { useShowNewAudio } from "@/hooks/useShowNewAudio";
import type { PreparedClip } from "@/lib/audio/prepareClip";
import { isOpen } from "@/lib/computer/isOpen";
import type { AppText } from "@/lib/i18n/text";
import { CLIP_SECONDS } from "@/lib/limits";
import { PROVIDERS } from "@/lib/providers/catalog";
import { sendForm } from "@/lib/sendForm";
import type { EngineStart } from "@/lib/tts/pickStart";
import type { ActionResult, ClonedVoice, Workspace } from "@/types/tts.types";
import { CloneResult } from "./CloneResult";
import { ConsentDialog } from "./ConsentDialog";
import { SampleField } from "./SampleField";

interface Consent {
  file: File;
  sentence: string;
}

// Tells clones apart that were never given a name of their own.
const timeStamp = () => new Date().toLocaleString("en-GB", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

interface CloneFormProps {
  workspaces: Workspace[];
  start: EngineStart;
  // The last audio of each voice that the linked computer made.
  lastAudio: Record<string, string | undefined>;
}

// A sample and a text in, the text in that voice out. The voice can then be saved.
export function CloneForm({ workspaces, start, lastAudio }: CloneFormProps) {
  const t = useT();
  const engine = useEngine(workspaces, start);
  const [clip, setClip] = useState<PreparedClip | null>(null);
  const [isAllowed, setIsAllowed] = useState(false);
  const [consent, setConsent] = useState<Consent | null>(null);
  const [isAskingConsent, setIsAskingConsent] = useState(false);
  const [clone, setClone] = useState<ClonedVoice | null>(null);
  const [audioId, setAudioId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [shownJobId, setShownJobId] = useState<string>();
  const { run, isPending, problem } = useAction<string>();
  const showNewAudio = useShowNewAudio();

  const api = engine.workspace?.connection;
  // A linked computer works on by itself, and the finished voice comes with its list of jobs.
  const computer = engine.workspace?.computer;
  const made = computer?.jobs.find((job) => job.clone?.voiceId);
  const madeVoice = made && engine.voices.find(({ id }) => id === made.clone?.voiceId);
  if (api && made && madeVoice && made.id !== shownJobId) {
    setShownJobId(made.id);
    setClone({ id: madeVoice.id, name: madeVoice.name, isReady: true, connectionId: api.id });
  }
  if (!api) return null;

  const { consentSentence, cloneNote, isOnThisComputer } = PROVIDERS[api.provider];
  const sentence = consentSentence?.[engine.language];
  const consentFile = consent && consent.sentence === sentence ? consent.file : null;
  // A sample is cloned once for each API. After that, only new text is sent. What a computer has is
  // known exactly, so there a voice that was deleted is gone at once.
  const isThere = clone?.connectionId === api.id && (!computer || engine.voices.some(({ id }) => id === clone.id));
  const voice = isThere ? clone : null;
  const isMaking = computer?.jobs.some((job) => job.clone && isOpen(job)) ?? false;

  const handleSample = (sample: PreparedClip | null) => {
    setClip(sample);
    setConsent(null);
    setClone(null);
    setAudioId(null);
  };

  const speak = async (voiceId: string) => {
    const result = await generateAudioAction({
      kind: "speech",
      connectionId: api.id,
      modelId: engine.model?.id,
      language: engine.language,
      speed: engine.speed,
      lines: [{ voiceId, text }],
    });
    if (result.data) setAudioId(result.data);
    return result;
  };

  const cloneAndSpeak = async (form: FormData): Promise<ActionResult<string>> => {
    const { data, status, message } = await sendForm(cloneVoiceAction, form);
    if (!data) return { status, message };
    // Kept even when speaking fails, so the next try does not clone again.
    setClone(data);
    setAudioId(null);
    return text.trim() && data.isReady ? speak(data.id) : { status, message };
  };

  const make = (action: () => Promise<ActionResult<string>>) => run(action, ({ data }) => showNewAudio(data));

  const startCloning = () => {
    if (!clip) return;
    const form = new FormData();
    form.set("connectionId", api.id);
    form.set("name", `${t("My voice")} ${timeStamp()}`);
    form.set("language", engine.language);
    form.set("clip", clip.file);
    form.set("hasConsent", "on");
    if (computer) {
      form.set("text", text);
      form.set("modelId", engine.model?.id ?? "");
      form.set("speed", String(engine.speed));
      return run(async () => {
        const { status, message } = await sendForm(cloneOnComputerAction, form);
        return { status, message };
      });
    }
    if (consentFile) form.set("consentClip", consentFile);
    make(() => cloneAndSpeak(form));
  };

  const findMissing = (): AppText | null => {
    if (!clip) return "Upload or record a voice sample first.";
    if (clip.isTooShort) return { key: "This is too short. A clone needs at least {seconds} seconds of speech.", values: { seconds: CLIP_SECONDS.min } };
    return isAllowed ? null : "Confirm that you may clone this voice.";
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (voice) return make(() => speak(voice.id));
    const missing = findMissing();
    if (missing) return run(async () => ({ status: "error", message: missing }));
    if (sentence) return setIsAskingConsent(true);
    startCloning();
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-6">
        <SampleField clip={clip} onChange={handleSample} />
        <SpokenTextField value={text} onChange={setText} />
        <EngineFields engine={engine} isCloning />

        {!voice && cloneNote && (
          <Message>
            {t(cloneNote)} {!isOnThisComputer && <Link href="/settings">{t("Open API settings")}</Link>}
          </Message>
        )}

        {!voice && (
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={isAllowed} onChange={(event) => setIsAllowed(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" />
            {t("This is my own voice, or this person clearly agreed to have it cloned.")}
          </label>
        )}

        {problem && <Message isError={problem.status === "error"}>{t(problem.message)}</Message>}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <SubmitButton label={t(voice ? "Generate audio" : "Clone voice")} pendingLabel={t(voice ? "Generating..." : "Cloning...")} isPending={isPending || isMaking} />
          <p role="status" className="text-sm text-muted-foreground">
            {isPending && !computer && t("This can take a minute or two. Keep the page open.")}
            {isMaking && t("You may close this page. The voice is here when you come back.")}
          </p>
        </div>
      </form>

      {sentence && (
        <ConsentDialog
          isOpen={isAskingConsent}
          onOpenChange={setIsAskingConsent}
          apiName={api.name}
          sentence={sentence}
          language={engine.language}
          file={consentFile}
          onFile={(file) => setConsent({ file, sentence })}
          onConfirm={startCloning}
        />
      )}

      {voice && (
        <CloneResult
          key={voice.id}
          voice={voice}
          audioId={computer ? (lastAudio[voice.id] ?? null) : audioId}
          // The provider may need a moment before it lists a new voice.
          savedName={engine.voices.find(({ id, isSaved }) => id === voice.id && isSaved)?.name}
        />
      )}
    </>
  );
}
