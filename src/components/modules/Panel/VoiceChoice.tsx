"use client";

import { deleteSampleAction } from "@/app/_actions/voice.actions";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { useT } from "@/components/shared/Language";
import type { SavedSample } from "@/types/tts.types";

function Option({ label, detail, isChosen, onChoose }: { label: string; detail: string; isChosen: boolean; onChoose: () => void }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 has-checked:border-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
      <input type="radio" name="voice-sample" checked={isChosen} onChange={onChoose} className="size-4 shrink-0 accent-primary outline-none" />
      <span className="min-w-0">
        <span className="block truncate font-medium">{label}</span>
        <span className="block text-sm text-muted-foreground tabular-nums">{detail}</span>
      </span>
    </label>
  );
}

// A voice of the API or model itself, one that the user gave before, or one that still has to be
// given.
export type VoiceKind = "ready" | "new" | { sampleId: string };

interface VoiceChoiceProps {
  samples: SavedSample[];
  chosen: VoiceKind;
  // False on the page that is only about cloning.
  hasReady: boolean;
  onChoose: (kind: VoiceKind) => void;
}

export function VoiceChoice({ samples, chosen, hasReady, onChoose }: VoiceChoiceProps) {
  const t = useT();
  const chosenSample = typeof chosen === "object" ? samples.find(({ id }) => id === chosen.sampleId) : undefined;
  if (!hasReady && samples.length === 0) return null;

  return (
    <div className="space-y-3">
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">{t("Whose voice?")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {hasReady && (
            <Option label={t("A ready voice")} detail={t("Voices of women and men, and the ones you saved")} isChosen={chosen === "ready"} onChoose={() => onChoose("ready")} />
          )}
          {samples.map((sample) => (
            <Option
              key={sample.id}
              label={sample.name}
              detail={t("{count} seconds", { count: sample.seconds })}
              isChosen={sample === chosenSample}
              onChoose={() => onChoose({ sampleId: sample.id })}
            />
          ))}
          <Option label={t("A new voice")} detail={t("Upload or record it")} isChosen={chosen !== "ready" && !chosenSample} onChoose={() => onChoose("new")} />
        </div>
      </fieldset>
      {chosenSample && (
        <div className="flex items-center gap-2">
          <audio key={chosenSample.id} controls preload="metadata" src={`/api/samples/${chosenSample.id}`} className="h-10 min-w-0 flex-1" aria-label={chosenSample.name} />
          <DeleteButton
            label={t("Delete this sample")}
            title={t("Delete {name}?", { name: chosenSample.name })}
            consequence={t("The recording is deleted from this app and cannot be restored. Voices that were cloned from it stay.")}
            action={deleteSampleAction.bind(null, chosenSample.id)}
          />
        </div>
      )}
    </div>
  );
}
