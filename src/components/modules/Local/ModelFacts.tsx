"use client";

import { useT } from "@/components/shared/Language";
import { Badge } from "@/components/ui/badge";
import type { AppText } from "@/lib/i18n/text";
import type { Fit, RatedModel } from "@/lib/local/fit";

export const FIT_LABELS: Record<Fit, AppText> = { good: "Runs well", slow: "Runs slowly", no: "Cannot run on this computer" };

// What a model is, and how it would do on this computer.
export function ModelFacts({ rated: { model, fit }, isDownloaded = false }: { rated: RatedModel; isDownloaded?: boolean }) {
  const t = useT();
  const details = [
    !isDownloaded && model.downloadGb > 0 && t("{size} GB to download", { size: model.downloadGb }),
    model.languageCount === 1 ? t("1 language") : model.languageCount && t("{count} languages", { count: model.languageCount }),
    model.license,
    !model.isCommercialAllowed && t("not for commercial use"),
  ];

  return (
    <div className="space-y-2">
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{model.name}</span>
        <Badge variant={fit === "good" ? "default" : fit === "slow" ? "secondary" : "destructive"}>{t(FIT_LABELS[fit])}</Badge>
        {model.speaks.includes("bn") && <Badge variant="outline">{t("Speaks Bangla")}</Badge>}
        {model.clones && <Badge variant="outline">{t("Clones voices")}</Badge>}
      </p>
      <p className="text-sm">{t(model.summary)}</p>
      <p className="text-sm text-muted-foreground">{details.filter(Boolean).join(" · ")}</p>
    </div>
  );
}
