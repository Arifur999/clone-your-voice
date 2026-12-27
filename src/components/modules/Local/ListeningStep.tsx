"use client";

import { Check } from "lucide-react";
import { cancelWeightsAction, chooseListeningModelAction, deleteWeightsAction, downloadWeightsAction } from "@/app/_actions/local.actions";
import { useT } from "@/components/shared/Language";
import { useNewLists } from "@/hooks/useNewLists";
import { useRefreshWhile } from "@/hooks/useRefreshWhile";
import { recommendListeningModel } from "@/lib/local/fit";
import { LISTENING_MODELS, type ListeningModel } from "@/lib/local/models";
import { isDownloading, type RunningStudio } from "@/lib/local/studio";
import { Done } from "./Done";
import { DownloadState } from "./DownloadState";
import type { ModelStepProps } from "./ModelStep";
import { StartButton } from "./StartButton";

function ListeningButton({ model: { id, name, downloadGb }, studio, isMain }: { model: ListeningModel; studio: RunningStudio; isMain?: boolean }) {
  const t = useT();
  const state = studio.listening[id];
  if (!state) return null;
  // With only one, there is nothing to choose.
  const isOnly = Object.values(studio.listening).filter(({ step }) => step === "ready").length === 1;
  return (
    <DownloadState
      name={name}
      sizeGb={downloadGb}
      state={state}
      isMain={isMain}
      onDownload={() => downloadWeightsAction(id)}
      onCancel={() => cancelWeightsAction(id)}
      onDelete={() => deleteWeightsAction(id)}
    >
      {isOnly ? (
        <p className="flex items-center gap-2 text-sm">
          <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
          {t("In use")}
        </p>
      ) : (
        <StartButton name={name} action={() => chooseListeningModelAction(id)} variant="outline" aria-label={t("Use {name}", { name })}>
          {t("Use this model")}
        </StartButton>
      )}
    </DownloadState>
  );
}

interface ListeningStepProps extends ModelStepProps {
  // True when the linked computer has it, but the website does not know that yet.
  isNews?: boolean;
}

export function ListeningStep({ computer, studio, refreshMs, isNews = false }: ListeningStepProps) {
  const t = useT();
  useRefreshWhile(isDownloading(studio), refreshMs);
  const recommended = recommendListeningModel(computer);
  const canListen = studio.isRunning && studio.canListen;
  useNewLists(canListen && isNews);

  const others = Object.values(LISTENING_MODELS).filter((model) => canListen || model !== recommended);
  return (
    <div className="space-y-6">
      {canListen ? (
        <Done title={t("Your computer can clone voices and write down recordings now")} />
      ) : (
        <section aria-labelledby="listening-title" className="space-y-4 rounded-lg border border-primary p-5">
          <div className="space-y-1">
            <p className="text-sm font-medium text-primary">{t("Recommended for this computer")}</p>
            <h2 id="listening-title" className="text-lg font-semibold">
              {recommended.name}
            </h2>
            <p className="text-sm text-muted-foreground">{t(recommended.summary)}</p>
          </div>
          {studio.isRunning ? <ListeningButton model={recommended} studio={studio} isMain /> : <p className="text-sm text-muted-foreground">{t(studio.reason)}</p>}
        </section>
      )}
      {studio.isRunning && (
        <section aria-labelledby="others-title" className="space-y-1">
          <h2 id="others-title" className="font-semibold">
            {t(canListen ? "Change the model" : "Or choose another one")}
          </h2>
          <ul className="divide-y">
            {others.map((model) => (
              <li key={model.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <div className="min-w-0">
                  <p className="font-medium">{model.name}</p>
                  <p className="text-sm text-muted-foreground">{t(model.summary)}</p>
                </div>
                <div className="shrink-0">
                  <ListeningButton model={model} studio={studio} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
