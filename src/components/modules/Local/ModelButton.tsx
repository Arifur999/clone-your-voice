"use client";

import { Check } from "lucide-react";
import { chooseModelAction, downloadModelAction } from "@/app/_actions/local.actions";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { useQuickAction } from "@/hooks/useQuickAction";
import type { LocalModel } from "@/lib/local/models";
import type { RunningStudio } from "@/lib/local/studio";
import { DownloadState } from "./DownloadState";

interface ModelButtonProps {
  model: LocalModel;
  studio: RunningStudio;
  isMain?: boolean;
}

export function ModelButton({ model, studio, isMain }: ModelButtonProps) {
  const t = useT();
  const { run, isPending } = useQuickAction();
  const state = studio.models[model.id];
  if (!state) return null;

  return (
    <DownloadState name={model.name} sizeGb={model.downloadGb} state={state} isMain={isMain} onDownload={() => downloadModelAction(model.id)}>
      {studio.inUse[0] === model.id ? (
        <p className="flex items-center gap-2 text-sm">
          <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
          {t("In use")}
        </p>
      ) : (
        <Button
          type="button"
          variant={isMain ? "default" : "outline"}
          disabled={isPending}
          aria-label={t("Use {name}", { name: model.name })}
          onClick={() => run(() => chooseModelAction(model.id))}
        >
          {t("Use this model")}
        </Button>
      )}
    </DownloadState>
  );
}
