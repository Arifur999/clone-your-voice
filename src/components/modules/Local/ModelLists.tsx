"use client";

import { ChevronDown } from "lucide-react";
import { useT } from "@/components/shared/Language";
import type { AppText } from "@/lib/i18n/text";
import type { Fit, RatedModel } from "@/lib/local/fit";
import { isDownloaded, type Studio } from "@/lib/local/studio";
import { ModelButton } from "./ModelButton";
import { ModelFacts } from "./ModelFacts";

const GROUPS: { fit: Fit; title: AppText }[] = [
  { fit: "good", title: "Run well on this computer" },
  { fit: "slow", title: "Run slowly on this computer" },
  { fit: "no", title: "Cannot run on this computer" },
];

interface ModelListsProps {
  rated: RatedModel[];
  // Left out where the app cannot reach VoiceStudio.
  studio?: Studio;
}

export function ModelLists({ rated, studio }: ModelListsProps) {
  const t = useT();

  return (
    <details className="group rounded-lg border">
      <summary className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-5 py-4 font-medium outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50">
        {t("All free models ({count})", { count: rated.length })}
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-6 px-5 pb-5">
        <p className="text-sm text-muted-foreground">{t("Choose another one if you like. You can have several.")}</p>
        {GROUPS.map(({ fit, title }) => {
          const models = rated.filter((item) => item.fit === fit);
          if (models.length === 0) return null;
          return (
            <div key={fit} className="space-y-1">
              <h2 className="text-sm font-medium text-muted-foreground">{t(title)}</h2>
              <ul className="divide-y">
                {models.map((item) => (
                  <li key={item.model.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                    <ModelFacts rated={item} isDownloaded={studio !== undefined && isDownloaded(studio, item.model.id)} />
                    {studio?.isRunning && (
                      <div className="shrink-0 sm:max-w-56">
                        {item.isElsewhere ? (
                          <p className="text-sm text-muted-foreground">{t("It is not made for this kind of computer.")}</p>
                        ) : (
                          <ModelButton model={item.model} studio={studio} warning={fit === "no" ? "This computer is too weak for this model, so it will probably not run." : undefined} />
                        )}
                      </div>
                    )}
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
