"use client";

import { Download, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { useQuickAction } from "@/hooks/useQuickAction";
import type { ModelState } from "@/lib/local/studio";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/types/tts.types";

interface DownloadStateProps {
  name: string;
  sizeGb: number;
  state: ModelState;
  isMain?: boolean;
  onDownload: () => Promise<ActionResult>;
  // Shown once it is downloaded.
  children: ReactNode;
}

// The button that downloads a model, then how far it is, then what can be done with it.
export function DownloadState({ name, sizeGb, state, isMain = false, onDownload, children }: DownloadStateProps) {
  const t = useT();
  const { run, isPending } = useQuickAction();

  if (state.step === "ready") return children;
  if (state.step === "blocked") return <p className="text-sm break-words text-muted-foreground">{t(state.reason)}</p>;
  if (state.step === "downloading") {
    return (
      <div className="w-full max-w-xs space-y-1">
        <div
          role="progressbar"
          aria-label={t("Downloading {name}", { name })}
          aria-valuenow={state.percent ?? undefined}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 min-w-40 overflow-hidden rounded-full bg-muted"
        >
          <div className={cn("h-full rounded-full bg-primary transition-[width]", state.percent === null && "animate-pulse")} style={{ width: `${state.percent ?? 100}%` }} />
        </div>
        <p className="text-sm text-muted-foreground tabular-nums">{state.percent === null ? t("Downloading...") : t("Downloading, {percent}%", { percent: state.percent })}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {state.step === "failed" && <Message isError>{t(state.reason)}</Message>}
      <Button type="button" variant={isMain ? "default" : "outline"} disabled={isPending} aria-label={t("Download {name}", { name })} onClick={() => run(onDownload)}>
        {isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
        {t(state.step === "failed" ? "Try again" : "Download ({size} GB)", { size: sizeGb })}
      </Button>
    </div>
  );
}
