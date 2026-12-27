"use client";

import { Check } from "lucide-react";
import { chooseModelAction, downloadModelAction } from "@/app/_actions/local.actions";
import { useT } from "@/components/shared/Language";
import type { LocalModel } from "@/lib/local/models";
import type { RunningStudio } from "@/lib/local/studio";
import { DownloadState } from "./DownloadState";
import { StartButton } from "./StartButton";

interface ModelButtonProps {
  model: LocalModel;
  studio: RunningStudio;
  isMain?: boolean;
}

export function ModelButton({ model, studio, isMain }: ModelButtonProps) {
  const t = useT();
  const { id, name } = model;
  const state = studio.models[id];
  const terms = studio.terms[id];
  if (!state) return null;

  return (
    <DownloadState name={name} sizeGb={model.downloadGb} state={state} terms={terms} isMain={isMain} onDownload={(agreedTo) => downloadModelAction(id, agreedTo)}>
      {studio.inUse[0] === id && !terms ? (
        <p className="flex items-center gap-2 text-sm">
          <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
          {t("In use")}
        </p>
      ) : (
        <StartButton
          name={name}
          terms={terms}
          action={(agreedTo) => chooseModelAction(id, agreedTo)}
          variant={isMain ? "default" : "outline"}
          aria-label={t("Use {name}", { name })}
        >
          {t("Use this model")}
        </StartButton>
      )}
    </DownloadState>
  );
}
