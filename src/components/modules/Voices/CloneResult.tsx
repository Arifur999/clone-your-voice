"use client";

import { Bookmark, BookmarkCheck, LoaderCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { saveVoiceAction } from "@/app/_actions/voice.actions";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { SavedAudio } from "@/components/shared/SavedAudio";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/useAction";
import type { ClonedVoice } from "@/types/tts.types";

interface CloneResultProps {
  voice: ClonedVoice;
  audioId: string | null;
  // The name it is saved under. Undefined while it is not saved.
  savedName: string | undefined;
}

// Hear the new voice, then keep it for later.
export function CloneResult({ voice, audioId, savedName }: CloneResultProps) {
  const t = useT();
  const [name, setName] = useState(() => t("My voice"));
  const { run, isPending, problem } = useAction();

  const handleSave = (event: FormEvent) => {
    event.preventDefault();
    run(() => saveVoiceAction({ connectionId: voice.connectionId, voiceId: voice.id, name }));
  };

  return (
    <section aria-labelledby="clone-title" className="mt-8 space-y-4 rounded-lg border p-5">
      <div className="space-y-1">
        <h2 id="clone-title" className="text-lg font-semibold">
          {t("Your cloned voice")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t(voice.isReady ? "To hear another text, change it above and generate again. The voice is not cloned again." : "The voice is still being prepared. Generate the audio in a minute.")}
        </p>
      </div>
      {audioId && <SavedAudio key={audioId} id={audioId} />}

      {savedName ? (
        <p className="flex items-start gap-2 text-sm">
          <BookmarkCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          {t("Saved as {name}. You find it in the list below and in the voice list of every page.", { name: savedName })}
        </p>
      ) : (
        <form onSubmit={handleSave} className="space-y-3">
          <Field id="voice-name" label={t("Voice name")}>
            <div className="flex flex-wrap gap-2">
              <Input id="voice-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={60} autoComplete="off" className="min-w-40 flex-1" />
              <Button type="submit" variant="outline" disabled={isPending}>
                {isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
                {t("Save voice")}
              </Button>
            </div>
          </Field>
          {problem && <Message isError>{t(problem.message)}</Message>}
        </form>
      )}
    </section>
  );
}
