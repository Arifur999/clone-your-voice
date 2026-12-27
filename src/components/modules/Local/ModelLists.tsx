"use client";

import { useT } from "@/components/shared/Language";
import type { AppText } from "@/lib/i18n/text";
import type { Fit, RatedModel } from "@/lib/local/fit";
import { VOICE_STUDIO } from "@/lib/local/models";
import type { Studio } from "@/lib/local/studio";
import { ModelButton } from "./ModelButton";
import { ModelFacts } from "./ModelFacts";

const GROUPS: { fit: Fit; title: AppText }[] = [
  { fit: "good", title: "Run well on this computer" },
  { fit: "slow", title: "Run slowly on this computer" },
  { fit: "no", title: "Too big for this computer" },
];

interface ModelListsProps {
  rated: RatedModel[];
  // Left out where the app cannot reach VoiceStudio.
  studio?: Studio;
}

export function ModelLists({ rated, studio }: ModelListsProps) {
  const t = useT();

  return (
    <section id="all-models" aria-labelledby="all-models-title" className="scroll-mt-20 space-y-6">
      <div className="space-y-1">
        <h2 id="all-models-title" className="text-lg font-semibold">
          {t("All free models")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("Choose another one if you like. You can have several.")}{" "}
          <a href={VOICE_STUDIO.site} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
            {t("VoiceStudio has a few more for experts.")}
          </a>
        </p>
        {studio?.isRunning === false && <p className="text-sm text-muted-foreground">{t("Once VoiceStudio is open, the download buttons appear next to the models.")}</p>}
      </div>
      {GROUPS.map(({ fit, title }) => {
        const models = rated.filter((item) => item.fit === fit);
        if (models.length === 0) return null;
        return (
          <div key={fit} className="space-y-1">
            <h3 className="text-sm font-medium text-muted-foreground">{t(title)}</h3>
            <ul className="divide-y">
              {models.map((item) => (
                <li key={item.model.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <ModelFacts rated={item} />
                  {studio?.isRunning && (
                    <div className="shrink-0 sm:max-w-56">
                      <ModelButton model={item.model} studio={studio} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
