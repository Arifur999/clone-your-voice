"use client";

import { ChevronDown } from "lucide-react";
import { cancelWeightsAction, deleteWeightsAction, downloadWeightsAction } from "@/app/_actions/local.actions";
import { useT } from "@/components/shared/Language";
import type { AppText } from "@/lib/i18n/text";
import { MODEL_KINDS, type OtherModel } from "@/lib/local/studio";
import { DownloadState } from "./DownloadState";

const TITLES: Record<OtherModel["kind"], AppText> = {
  speech: "Speak a text",
  listening: "Turn speech into text",
  translation: "Translate",
  speakers: "Tell speakers apart",
  other: "Something else",
};

// The rest of VoiceStudio's own list, so nothing in it is missing here.
export function OtherModels({ models }: { models: OtherModel[] }) {
  const t = useT();
  if (models.length === 0) return null;

  return (
    <details className="group rounded-lg border">
      <summary className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-5 py-4 font-medium outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50">
        {t("Everything else in VoiceStudio ({count})", { count: models.length })}
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-6 px-5 pb-5">
        <p className="text-sm text-muted-foreground">
          {t("VoiceStudio uses these in its own window, for dictation and dubbing. For your voice here you do not need them.")}
        </p>
        {MODEL_KINDS.map((kind) => {
          const ofKind = models.filter((model) => model.kind === kind);
          if (ofKind.length === 0) return null;
          return (
            <div key={kind} className="space-y-1">
              <h2 className="text-sm font-medium text-muted-foreground">{t(TITLES[kind])}</h2>
              <ul className="divide-y">
                {ofKind.map(({ id, name, sizeGb, state, terms }) => (
                  <li key={id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                    <div className="min-w-0">
                      <p className="font-medium break-words">{name}</p>
                      <p className="text-sm break-words text-muted-foreground">{id}</p>
                    </div>
                    <div className="shrink-0">
                      <DownloadState
                        name={name}
                        sizeGb={sizeGb && Math.max(0.1, Math.round(sizeGb * 10) / 10)}
                        state={state}
                        terms={terms ?? undefined}
                        onDownload={(agreedTo) => downloadWeightsAction(id, agreedTo)}
                        onCancel={() => cancelWeightsAction(id)}
                        onDelete={() => deleteWeightsAction(id)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </details>
  );
}
