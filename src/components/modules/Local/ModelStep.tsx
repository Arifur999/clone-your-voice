"use client";

import { useT } from "@/components/shared/Language";
import { useNewLists } from "@/hooks/useNewLists";
import { useRefreshWhile } from "@/hooks/useRefreshWhile";
import type { Computer } from "@/lib/local/computer";
import { rateModels, recommendModel } from "@/lib/local/fit";
import { localModel } from "@/lib/local/models";
import { findChosen, hasNewModel, isDownloaded, isDownloading, type Studio } from "@/lib/local/studio";
import { ComputerFacts } from "./ComputerFacts";
import { Done } from "./Done";
import { ModelButton } from "./ModelButton";
import { ModelLists } from "./ModelLists";
import { OpenStudio } from "./OpenStudio";
import { OtherModels } from "./OtherModels";
import { Recommendation } from "./Recommendation";

export interface ModelStepProps {
  computer: Computer;
  studio: Studio;
  // How often the page looks again while something is downloaded.
  refreshMs: number;
}

interface VoiceModelStepProps extends ModelStepProps {
  isLinked?: boolean;
  // Of the linked computer, when VoiceStudio can be opened there.
  linkedName?: string;
}

// The computer, the model that fits it best, and all the others.
export function ModelStep({ computer, studio, refreshMs, isLinked = false, linkedName }: VoiceModelStepProps) {
  const t = useT();
  useRefreshWhile(isDownloading(studio), refreshMs);
  useNewLists(isLinked && hasNewModel(studio));

  const rated = rateModels(computer);
  const recommended = recommendModel(rated);
  const chosenId = findChosen(studio);
  const isRecommendedChosen = recommended !== null && chosenId === recommended.model.id;
  const chosen = chosenId && localModel(chosenId);

  return (
    <div className="space-y-6">
      <section aria-labelledby="facts-title" className="space-y-4 rounded-lg border p-5">
        <h2 id="facts-title" className="font-semibold">
          {t("Your computer")}
        </h2>
        <ComputerFacts computer={computer} />
      </section>
      {chosen && <Done title={t("{name} speaks your text", { name: chosen.name })} />}
      {!isRecommendedChosen && (
        <Recommendation recommended={recommended} isDownloaded={recommended !== null && isDownloaded(studio, recommended.model.id)}>
          {studio.isRunning ? (
            recommended && <ModelButton model={recommended.model} studio={studio} isMain={!chosen} />
          ) : (
            <p className="text-sm text-muted-foreground">{t(studio.reason)}</p>
          )}
        </Recommendation>
      )}
      <ModelLists rated={rated} studio={studio} />
      {studio.isRunning && <OtherModels models={studio.others} />}
      {linkedName && <OpenStudio name={linkedName} />}
    </div>
  );
}
