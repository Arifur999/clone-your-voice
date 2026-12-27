"use client";

import { Download } from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { ProgressBar } from "@/components/shared/ProgressBar";
import type { ModelState, ModelTerms } from "@/lib/local/studio";
import type { ActionResult } from "@/types/tts.types";
import { StartButton } from "./StartButton";

interface DownloadStateProps {
  name: string;
  sizeGb: number;
  state: ModelState;
  terms?: ModelTerms;
  isMain?: boolean;
  onDownload: (agreedTo?: string) => Promise<ActionResult>;
  // Shown once it is downloaded.
  children: ReactNode;
}

// The button that downloads a model, then how far it is, then what can be done with it.
export function DownloadState({ name, sizeGb, state, terms, isMain = false, onDownload, children }: DownloadStateProps) {
  const t = useT();

  if (state.step === "ready") return children;
  if (state.step === "blocked") return <p className="text-sm break-words text-muted-foreground">{t(state.reason)}</p>;
  if (state.step === "downloading") {
    return (
      <div className="w-full max-w-xs space-y-1">
        <ProgressBar label={t("Downloading {name}", { name })} percent={state.percent} />
        <p className="text-sm text-muted-foreground tabular-nums">{state.percent === null ? t("Downloading...") : t("Downloading, {percent}%", { percent: state.percent })}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {state.step === "failed" && <Message isError>{t(state.reason)}</Message>}
      <StartButton
        name={name}
        terms={terms}
        action={onDownload}
        icon={<Download aria-hidden="true" />}
        variant={isMain ? "default" : "outline"}
        aria-label={t("Download {name}", { name })}
      >
        {t(state.step === "failed" ? "Try again" : "Download ({size} GB)", { size: sizeGb })}
      </StartButton>
    </div>
  );
}
