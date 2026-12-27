"use client";

import { Check, Download, LoaderCircle, X } from "lucide-react";
import type { ReactNode } from "react";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Button } from "@/components/ui/button";
import { useQuickAction } from "@/hooks/useQuickAction";
import type { AppText } from "@/lib/i18n/text";
import type { ModelState, ModelTerms } from "@/lib/local/studio";
import type { ActionResult } from "@/types/tts.types";
import { StartButton } from "./StartButton";

interface DownloadStateProps {
  name: string;
  sizeGb: number | null;
  state: ModelState;
  terms?: ModelTerms;
  isMain?: boolean;
  // Said before the download starts.
  warning?: AppText;
  onDownload: (agreedTo?: string) => Promise<ActionResult>;
  onCancel: () => Promise<ActionResult>;
  onDelete: () => Promise<ActionResult>;
  // Shown once it is downloaded. Without it, only that it is.
  children?: ReactNode;
}

function Downloading({ name, percent, onCancel }: { name: string; percent: number | null; onCancel?: () => Promise<ActionResult> }) {
  const t = useT();
  const { run, isPending } = useQuickAction();
  return (
    <div className="flex w-full max-w-xs items-end gap-3">
      <div className="min-w-0 flex-1 space-y-1">
        <ProgressBar label={t("Downloading {name}", { name })} percent={percent} />
        <p className="text-sm text-muted-foreground tabular-nums">{percent === null ? t("Downloading...") : t("Downloading, {percent}%", { percent })}</p>
      </div>
      {onCancel && (
        <Button type="button" variant="outline" size="sm" disabled={isPending} aria-label={t("Cancel the download of {name}", { name })} onClick={() => run(onCancel)}>
          {isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <X aria-hidden="true" />}
          {t("Cancel")}
        </Button>
      )}
    </div>
  );
}

// The button that downloads a model, then how far it is, then what can be done with it.
export function DownloadState({ children, ...props }: DownloadStateProps) {
  const t = useT();
  const { name, sizeGb, state, terms, isMain = false, warning, onDownload, onCancel, onDelete } = props;

  if (state.step === "blocked") {
    return (
      <div className="space-y-3 text-sm text-muted-foreground">
        <p className="break-words">
          {t(state.reason)}{" "}
          {state.guide && (
            <a href={state.guide} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
              {t("See how")}
            </a>
          )}
        </p>
        {state.files && <DownloadState {...props} state={state.files} isMain={false} warning={warning ?? "It does not speak right after the download. A few steps by hand come after it."} />}
      </div>
    );
  }
  if (state.step === "downloading") return <Downloading name={name} percent={state.percent} onCancel={state.canCancel ? onCancel : undefined} />;
  if (state.step === "ready") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {children ?? (
          <p className="flex items-center gap-2 text-sm">
            <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
            {t("Downloaded")}
          </p>
        )}
        {state.canDelete && (
          <DeleteButton
            label={t("Delete {name}", { name })}
            title={t("Delete {name}?", { name })}
            consequence={t("This makes room on the computer. Your voices and audio stay. To use the model again, it has to be downloaded again.")}
            action={onDelete}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {state.step === "failed" && <Message isError>{t(state.reason)}</Message>}
      <StartButton
        name={name}
        terms={terms}
        warning={warning}
        action={onDownload}
        icon={<Download aria-hidden="true" />}
        variant={isMain ? "default" : "outline"}
        aria-label={t("Download {name}", { name })}
      >
        {state.step === "failed" ? t("Try again") : sizeGb ? t("Download ({size} GB)", { size: sizeGb }) : t("Download")}
      </StartButton>
    </div>
  );
}
