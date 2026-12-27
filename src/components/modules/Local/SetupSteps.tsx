"use client";

import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { downloadListeningModelAction } from "@/app/_actions/local.actions";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import type { AppText } from "@/lib/i18n/text";
import type { Computer } from "@/lib/local/computer";
import { localModel, type ListeningModel, type LocalModel } from "@/lib/local/models";
import type { Studio } from "@/lib/local/studio";
import { cn } from "@/lib/utils";
import { DownloadState } from "./DownloadState";
import { ModelButton } from "./ModelButton";
import { Step } from "./Step";
import { StudioDownload } from "./StudioDownload";

function InstallStudio({ computer, reason, isInstalled }: { computer: Computer; reason: AppText; isInstalled?: boolean }) {
  const t = useT();
  const router = useRouter();
  const [isChecking, startTransition] = useTransition();

  // Somebody who comes back to this page may have just opened VoiceStudio.
  useEffect(() => {
    const check = () => startTransition(() => router.refresh());
    window.addEventListener("focus", check);
    return () => window.removeEventListener("focus", check);
  }, [router]);

  if (isInstalled) return <p className="text-sm text-muted-foreground">{t(reason)}</p>;
  return (
    <>
      <StudioDownload computer={computer}>
        <Button type="button" variant="outline" disabled={isChecking} onClick={() => startTransition(() => router.refresh())}>
          <RefreshCw className={cn(isChecking && "animate-spin")} aria-hidden="true" />
          {t("Check again")}
        </Button>
      </StudioDownload>
      <p className="text-sm text-muted-foreground">{t(reason)}</p>
    </>
  );
}

const studioTitle = (studio: Studio): AppText => {
  if (studio.isRunning) return "VoiceStudio is running";
  return studio.isInstalled ? "Start VoiceStudio" : "Install VoiceStudio and open it";
};

interface SetupStepsProps {
  computer: Computer;
  studio: Studio;
  model: LocalModel;
  // Null where voices cannot be cloned.
  listening: ListeningModel | null;
}

// From nothing to the first cloned voice, with the model recommended for this computer.
export function SetupSteps({ computer, studio, model, listening }: SetupStepsProps) {
  const t = useT();
  // Maybe not the recommended one.
  const chosen = studio.isRunning ? studio.inUse.map(localModel).find((item) => item && studio.models[item.id]?.step === "ready") : undefined;
  const isChosen = chosen !== undefined;
  const canListen = studio.isRunning && studio.canListen;
  const listeningState = studio.isRunning && listening ? studio.listening[listening.id] : undefined;

  return (
    <ol className="space-y-6">
      <Step number={1} title={t(studioTitle(studio))} isDone={studio.isRunning}>
        {!studio.isRunning && <InstallStudio computer={computer} {...studio} />}
      </Step>
      <Step number={2} title={t("Get the voice model {name}", { name: (chosen ?? model).name })} isDone={isChosen}>
        {studio.isRunning && !isChosen && <ModelButton model={model} studio={studio} isMain />}
        <p className="text-sm text-muted-foreground">
          <a href="#all-models" className="text-primary underline underline-offset-4">
            {t(isChosen ? "Add another model from the list" : "Or choose another model from the list")}
          </a>
        </p>
      </Step>
      {listening && (
        <Step number={3} title={t("Get the speech-to-text model {name}", { name: listening.name })} isDone={canListen}>
          {!canListen && <p className="text-sm text-muted-foreground">{t("Cloning needs it, to know what your sample says. It also writes down any recording.")}</p>}
          {listeningState && !canListen && (
            <DownloadState
              name={listening.name}
              sizeGb={listening.downloadGb}
              state={listeningState}
              isMain={isChosen}
              onDownload={() => downloadListeningModelAction(listening.id)}
            >
              {null}
            </DownloadState>
          )}
        </Step>
      )}
      <Step number={listening ? 4 : 3} title={t(listening ? "Clone your voice and use it" : "Write text and hear it")}>
        {isChosen && (
          <div className="flex flex-wrap gap-2">
            {listening && (
              <Button asChild variant={canListen ? "default" : "outline"}>
                <Link href="/voices">{t("Clone voice")}</Link>
              </Button>
            )}
            <Button asChild variant={listening ? "outline" : "default"}>
              <Link href="/">{t("Text to speech")}</Link>
            </Button>
          </div>
        )}
      </Step>
    </ol>
  );
}
