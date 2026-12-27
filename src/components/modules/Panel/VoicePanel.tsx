"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { generateAudioAction } from "@/app/_actions/speech.actions";
import { cloneOnComputerAction, cloneVoiceAction, saveSampleAction } from "@/app/_actions/voice.actions";
import { EngineFields } from "@/components/modules/Speech/EngineFields";
import { CloneResult } from "@/components/modules/Voices/CloneResult";
import { ConsentDialog } from "@/components/modules/Voices/ConsentDialog";
import { SampleField } from "@/components/modules/Voices/SampleField";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { SpokenTextField } from "@/components/shared/SpokenTextField";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { VoiceSelect } from "@/components/shared/VoiceSelect";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/useAction";
import { useEngine } from "@/hooks/useEngine";
import { useShowNewAudio } from "@/hooks/useShowNewAudio";
import type { PreparedClip } from "@/lib/audio/prepareClip";
import { isOpen } from "@/lib/computer/isOpen";
import { freeName } from "@/lib/freeName";
import type { AppText } from "@/lib/i18n/text";
import { CLIP_SECONDS, MAX_TEXT_LENGTH } from "@/lib/limits";
import { PROVIDERS } from "@/lib/providers/catalog";
import { sendForm } from "@/lib/sendForm";
import { listCloning } from "@/lib/tts/listCloning";
import { pickVoice, type EngineStart } from "@/lib/tts/pickStart";
import { cn } from "@/lib/utils";
import type { ComputerJob } from "@/types/computer.types";
import type { ActionResult, ClonedVoice, SavedSample, Workspace } from "@/types/tts.types";
import { VoiceChoice, type VoiceKind } from "./VoiceChoice";

interface Consent {
  file: File;
  sentence: string;
}

interface Clone {
  voice: ClonedVoice;
  // What it was made from: the id of a sample, or a recording that is not kept. Null for a voice
  // from an earlier visit.
  source: string | File | null;
}

// A voice that the linked computer made from a recording that is not kept. Only this panel shows
// it, until the user decides about it.
const isUndecided = ({ clone }: ComputerJob) => clone !== null && !clone.sampleId;

const toForm = (fields: Record<string, string | File>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
};

// Tells clones apart that are not kept, and so have no name of their own.
const timeStamp = () => new Date().toLocaleString("en-GB", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

interface VoicePanelProps {
  workspaces: Workspace[];
  start: EngineStart;
  // The voices that the user gave before.
  samples: SavedSample[];
  // Only on the page that is about cloning: the last audio of every voice, by its id. It is shown
  // right below there. Elsewhere all the user's audio is.
  lastAudio?: Record<string, string | undefined>;
}

// A voice and a text in, audio out. The voice is a ready one or the user's own. A sample that is
// kept only has to be given once: it is cloned with every API the first time it is used there.
export function VoicePanel({ workspaces, start, samples, lastAudio }: VoicePanelProps) {
  const t = useT();
  const undecided = lastAudio && workspaces.find(({ computer }) => computer?.jobs.some(isUndecided));
  const [kind, setKind] = useState<VoiceKind>(!lastAudio ? "ready" : samples[0] && !undecided ? { sampleId: samples[0].id } : "new");
  const isCloning = kind !== "ready";
  const engine = useEngine(isCloning ? listCloning(workspaces) : workspaces, undecided ? { ...start, connectionId: undecided.connection.id } : start);
  const [readyId, setReadyId] = useState(start.voiceId);
  const [clip, setClip] = useState<PreparedClip | null>(null);
  const [isKept, setIsKept] = useState(true);
  const [typedName, setName] = useState<string | null>(null);
  const name = typedName ?? freeName(t("My voice"), samples.map((saved) => saved.name));
  const [isAllowed, setIsAllowed] = useState(false);
  const [consent, setConsent] = useState<Consent | null>(null);
  const [isAskingConsent, setIsAskingConsent] = useState(false);
  const [clone, setClone] = useState<Clone | null>(null);
  const [text, setText] = useState("");
  // The recording that the linked computer got last.
  const [sentClip, setSentClip] = useState<File | null>(null);
  const [shownJobId, setShownJobId] = useState<string>();
  const { run, isPending, problem } = useAction<string>(engine.choice.key, [text, kind, readyId, clip, isAllowed, engine.language, engine.speed]);
  const showNewAudio = useShowNewAudio();

  const api = engine.workspace?.connection;
  const sample = typeof kind === "object" ? samples.find(({ id }) => id === kind.sampleId) : undefined;
  const source = sample?.id ?? clip?.file ?? null;
  // A linked computer works on by itself, and the finished voice comes with its list of jobs. It
  // belongs to the recording that was sent, and not to another one that was chosen since.
  const computer = engine.workspace?.computer;
  const isSent = isCloning && !sample && (!clip || clip.file === sentClip);
  const made = isSent ? computer?.jobs.findLast((job) => isUndecided(job) && job.clone?.voiceId) : undefined;
  const madeVoice = made && engine.voices.find(({ id }) => id === made.clone?.voiceId);
  if (api && made && madeVoice && made.id !== shownJobId) {
    setShownJobId(made.id);
    setClone({ voice: { id: madeVoice.id, name: madeVoice.name, isReady: true, connectionId: api.id }, source });
  }
  const { consentSentence, cloneNote, isOnThisComputer } = api ? PROVIDERS[api.provider] : {};
  const sentence = consentSentence?.[engine.language];
  const consentFile = consent && consent.sentence === sentence ? consent.file : null;
  // A sample is cloned once for each API. After that, only new text is sent, also while the API
  // still prepares the voice.
  const ready = pickVoice(engine.voices, readyId);
  const known = isCloning ? sample && engine.voices.find((item) => item.sampleId === sample.id) : ready;
  // An API may need a moment before it lists a new voice. What a computer has is known exactly, so
  // there a voice that was deleted is gone at once.
  const isThere = isCloning && clone?.source === source && clone.voice.connectionId === api?.id && (!computer || engine.voices.some(({ id }) => id === clone.voice.id));
  const voice: ClonedVoice | null = known && api ? { id: known.id, name: known.name, isReady: known.isReady, connectionId: api.id } : isThere ? clone.voice : null;
  const savedName = engine.voices.find(({ id, isSaved }) => id === voice?.id && isSaved)?.name;
  const isMaking = isCloning && !voice && (computer?.jobs.some((job) => job.clone?.sampleId === (sample?.id ?? null) && isOpen(job)) ?? false);

  const handleClip = (next: PreparedClip | null) => {
    setClip(next);
    setConsent(null);
  };
  const handleKind = (next: VoiceKind) => {
    setKind(next);
    handleClip(null);
    setName(null);
    // So that a voice nobody decided about is there again.
    setShownJobId(undefined);
  };

  const speak = async (voiceId: string) =>
    generateAudioAction({
      kind: "speech",
      connectionId: api?.id,
      modelId: engine.model?.id,
      language: engine.language,
      speed: engine.speed,
      lines: [{ voiceId, text }],
    });

  const cloneAndSpeak = async (form: FormData, madeFrom: Clone["source"]): Promise<ActionResult<string>> => {
    const { data, status, message } = await sendForm(cloneVoiceAction, form);
    if (!data) return { status, message };
    // Kept even when speaking fails, so the next try does not clone again.
    setClone({ voice: data, source: madeFrom });
    return text.trim() && data.isReady ? speak(data.id) : { status, message };
  };

  const make = (action: () => Promise<ActionResult<string>>) => run(action, ({ data }) => showNewAudio(data));

  const cloneOnComputer = async (form: FormData): Promise<ActionResult<string>> => {
    form.set("text", text);
    form.set("modelId", engine.model?.id ?? "");
    form.set("speed", String(engine.speed));
    const { status, message } = await sendForm(cloneOnComputerAction, form);
    if (status === "success") setSentClip(clip?.file ?? null);
    return { status, message };
  };

  const startCloning = () =>
    make(async () => {
      let sampleId = sample?.id;
      if (!sampleId && isKept && clip) {
        // First, so the voice does not have to be given again when cloning fails.
        const { data, status, message } = await sendForm(saveSampleAction, toForm({ name, hasConsent: "on", clip: clip.file }));
        if (!data) return { status, message };
        sampleId = data;
        // Not when another one was chosen in the meantime.
        setKind((current) => (current === "new" ? { sampleId: data } : current));
      }
      const form = toForm({
        name: sampleId ? name : `${t("My voice")} ${timeStamp()}`,
        hasConsent: "on",
        connectionId: api?.id ?? "",
        language: engine.language,
        ...(sampleId ? { sampleId } : clip && { clip: clip.file }),
      });
      if (computer) return cloneOnComputer(form);
      if (consentFile) form.set("consentClip", consentFile);
      return cloneAndSpeak(form, sampleId ?? clip?.file ?? null);
    });

  const findProblem = (): AppText | null => {
    // Before anything is cloned for it.
    if (text.trim().length > MAX_TEXT_LENGTH) return { key: "Keep the text under {maximum} characters.", values: { maximum: MAX_TEXT_LENGTH } };
    if (voice || sample) return null;
    if (!clip) return "Upload or record a voice sample first.";
    if (clip.isTooShort) return { key: "This is too short. A clone needs at least {seconds} seconds of speech.", values: { seconds: CLIP_SECONDS.min } };
    return isAllowed ? null : "Confirm that you may clone this voice.";
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const message = findProblem();
    if (message) return run(async () => ({ status: "error", message }));
    if (voice) return make(() => speak(voice.id));
    if (sentence) return setIsAskingConsent(true);
    startCloning();
  };

  return (
    <>
      <form onSubmit={handleSubmit} className={cn("grid gap-6", api && "xl:grid-cols-[minmax(0,1fr)_19rem] xl:grid-rows-[auto_1fr]")}>
        <div className="min-w-0 space-y-6">
          <VoiceChoice samples={samples} chosen={kind} hasReady={!lastAudio} onChoose={handleKind} />
          {!isCloning && api && (
            <Field id="voice" label={t("Voice")}>
              <VoiceSelect id="voice" voices={engine.voices} value={ready?.id ?? ""} onChange={setReadyId} />
            </Field>
          )}
          {isCloning && !sample && <SampleField clip={clip} onChange={handleClip} />}
          {isCloning && !sample && clip && !clip.isTooShort && (
            <div className="space-y-4 rounded-lg border p-4">
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" checked={isKept} onChange={(event) => setIsKept(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" />
                <span>
                  <span className="block font-medium">{t("Keep this voice, so I do not have to give it again")}</span>
                  <span className="block text-muted-foreground">{t("The sample stays in your account until you delete it. Nobody else can hear it.")}</span>
                </span>
              </label>
              {isKept && (
                <Field id="sample-name" label={t("Voice name")}>
                  <Input id="sample-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={60} autoComplete="off" />
                </Field>
              )}
            </div>
          )}
          <SpokenTextField value={text} onChange={setText} />
        </div>

        <section aria-label={t("What speaks it")} className={cn("min-w-0", api && "xl:row-span-2 xl:self-start xl:rounded-lg xl:border xl:p-5")}>
          <EngineFields engine={engine} isCloning={isCloning} />
        </section>

        <div className="min-w-0 space-y-6">
          {isCloning && !voice && cloneNote && (
            <Message>
              {t(cloneNote)} {!isOnThisComputer && <Link href="/settings">{t("Open API settings")}</Link>}
            </Message>
          )}

          {isCloning && !voice && !sample && (
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={isAllowed} onChange={(event) => setIsAllowed(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" />
              {t("This is my own voice, or this person clearly agreed to have it cloned.")}
            </label>
          )}

          {isCloning && voice && !voice.isReady && <Message>{t("The voice is still being prepared. Generate the audio in a minute.")}</Message>}

          {problem && <Message isError={problem.status === "error"}>{t(problem.message)}</Message>}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <SubmitButton
              label={t(voice || !isCloning ? "Generate audio" : "Clone voice")}
              pendingLabel={t(voice || !isCloning ? "Generating..." : "Cloning...")}
              isPending={isPending || isMaking}
              disabled={!engine.model || (!isCloning && !voice)}
            />
            <p role="status" className="text-sm text-muted-foreground">
              {isPending && !computer && t("This can take a minute or two. Keep the page open.")}
              {isMaking && t("You may close this page. The voice is here when you come back.")}
            </p>
          </div>
        </div>
      </form>

      {isCloning && api && sentence && (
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

      {isCloning && voice && (lastAudio || !savedName) && <CloneResult key={voice.id} voice={voice} audioId={lastAudio?.[voice.id] ?? null} savedName={savedName} />}
    </>
  );
}
