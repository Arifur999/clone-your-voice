"use client";

import { ExternalLink, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { downloadListeningModelAction } from "@/app/_actions/local.actions";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import type { AppText } from "@/lib/i18n/text";
import { localModel, VOICE_STUDIO, type ListeningModel, type LocalModel } from "@/lib/local/models";
import type { Studio } from "@/lib/local/studio";
import { cn } from "@/lib/utils";
import { DownloadState } from "./DownloadState";
import { ModelButton } from "./ModelButton";
import { Step } from "./Step";

function InstallStudio({ reason }: { reason: AppText }) {
  const t = useT();
  const router = useRouter();
  const [isChecking, startTransition] = useTransition();

  return (
    <>
      <p className="text-sm text-muted-foreground">
        {t("A free app that runs the models. The installer is about {megabytes} MB. With its first models it needs about {gigabytes} GB of disk space.", {
          megabytes: VOICE_STUDIO.installerMb,
          gigabytes: VOICE_STUDIO.diskGb,
        })}{" "}
        {t("If you have it already, open it.")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <a href={VOICE_STUDIO.download} target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden="true" />
            {t("Download VoiceStudio")}
          </a>
        </Button>
        <Button type="button" variant="outline" disabled={isChecking} onClick={() => startTransition(() => router.refresh())}>
          <RefreshCw className={cn(isChecking && "animate-spin")} aria-hidden="true" />
          {t("Check again")}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{t(reason)}</p>
    </>
  );
}

interface SetupStepsProps {
  studio: Studio;
  model: LocalModel;
  listening: ListeningModel;
}

// From nothing to the first cloned voice, with the model recommended for this computer.
export function SetupSteps({ studio, model, listening }: SetupStepsProps) {
  const t = useT();
  // Maybe not the recommended one.
  const chosen = studio.isRunning ? studio.inUse.map(localModel).find((item) => item && studio.models[item.id]?.step === "ready") : undefined;
  const isChosen = chosen !== undefined;
  const canListen = studio.isRunning && studio.canListen;
  const listeningState = studio.isRunning ? studio.listening[listening.id] : undefined;

  return (
    <ol className="space-y-6">
      <Step number={1} title={t(studio.isRunning ? "VoiceStudio is running" : "Install VoiceStudio and open it")} isDone={studio.isRunning}>
        {!studio.isRunning && <InstallStudio reason={studio.reason} />}
      </Step>
      <Step number={2} title={t("Get the voice model {name}", { name: (chosen ?? model).name })} isDone={isChosen}>
        {studio.isRunning && !isChosen && <ModelButton model={model} studio={studio} isMain />}
      </Step>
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
      <Step number={4} title={t("Clone your voice and use it")}>
        {isChosen && (
          <div className="flex flex-wrap gap-2">
            <Button asChild variant={canListen ? "default" : "outline"}>
              <Link href="/voices">{t("Clone voice")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">{t("Text to speech")}</Link>
            </Button>
          </div>
        )}
      </Step>
    </ol>
  );
}
