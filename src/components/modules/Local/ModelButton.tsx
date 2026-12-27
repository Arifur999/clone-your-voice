"use client";

import { Check } from "lucide-react";
import { cancelModelAction, chooseModelAction, deleteModelAction, downloadModelAction } from "@/app/_actions/local.actions";
import { useT } from "@/components/shared/Language";
import type { AppText } from "@/lib/i18n/text";
import type { LocalModel } from "@/lib/local/models";
import type { RunningStudio } from "@/lib/local/studio";
import { DownloadState } from "./DownloadState";
import { StartButton } from "./StartButton";

interface ModelButtonProps {
  model: LocalModel;
  studio: RunningStudio;
  isMain?: boolean;
  // Why downloading it may be for nothing.
  warning?: AppText;
}

export function ModelButton({ model, studio, isMain, warning }: ModelButtonProps) {
  const t = useT();
  const { id, name } = model;
  const state = studio.models[id];
  const terms = studio.terms[id];
  if (!state) return null;

  return (
    <DownloadState
      name={name}
      sizeGb={model.downloadGb}
      state={state}
      terms={terms}
      isMain={isMain}
      warning={warning}
      onDownload={(agreedTo) => downloadModelAction(id, agreedTo)}
      onCancel={() => cancelModelAction(id)}
      onDelete={() => deleteModelAction(id)}
    >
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
