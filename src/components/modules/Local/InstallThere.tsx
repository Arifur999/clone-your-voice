"use client";

import { Download, LoaderCircle } from "lucide-react";
import { installStudioAction } from "@/app/_actions/computer.actions";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Button } from "@/components/ui/button";
import { useQuickAction } from "@/hooks/useQuickAction";
import { VOICE_STUDIO } from "@/lib/local/models";
import type { ComputerView } from "@/types/computer.types";
import { Step } from "./Step";

function InstallProgress({ percent }: { percent: number | null }) {
  const t = useT();
  return (
    <div className="max-w-md space-y-1" role="status">
      <ProgressBar label={t("Installing VoiceStudio")} percent={percent} />
      <p className="text-sm text-muted-foreground tabular-nums">
        {percent === null ? t("Installing. This takes a minute or two.") : t("Downloading, {percent}%", { percent })}
      </p>
    </div>
  );
}

// Installs VoiceStudio on the linked computer, from wherever this page is open.
export function InstallThere({ computer: { name, install, isOnline, facts } }: { computer: ComputerView }) {
  const t = useT();
  const { run, isPending } = useQuickAction();
  const isInstalling = install !== null && !install.hasFailed;
  const freeGb = facts?.freeDiskGb ?? null;

  return (
    <section aria-labelledby="install-title" className="space-y-4 rounded-lg border border-primary p-5">
      <div className="space-y-1">
        <h2 id="install-title" className="text-lg font-semibold">
          {t("Install VoiceStudio on {name}", { name })}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("A free app that runs the models. With its first models it needs about {gigabytes} GB of disk space.", { gigabytes: VOICE_STUDIO.diskGb })}
        </p>
      </div>
      {freeGb !== null && freeGb < VOICE_STUDIO.diskGb && !isInstalling && (
        <Message isError>{t("Only {gigabytes} GB is free on that computer. Make some room first.", { gigabytes: Math.floor(freeGb) })}</Message>
      )}
      {install?.hasFailed && (
        <Message isError>
          {t("It could not be installed. Check the internet there and try again.")}{" "}
          <a href={VOICE_STUDIO.download} target="_blank" rel="noreferrer">
            {t("Or download it yourself on that computer")}
          </a>
        </Message>
      )}
      {isInstalling ? (
        <InstallProgress percent={install.percent} />
      ) : (
        <Button type="button" size="lg" disabled={isPending || !isOnline} onClick={() => run(installStudioAction)}>
          {isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
          {t(install?.hasFailed ? "Try again" : "Install")}
        </Button>
      )}
    </section>
  );
}

// VoiceStudio asks once, at the computer itself, before it fetches what it needs.
export function FirstClick({ name }: { name: string }) {
  const t = useT();
  return (
    <section aria-labelledby="first-click-title" className="space-y-5 rounded-lg border border-primary p-5">
      <div className="space-y-1">
        <h2 id="first-click-title" className="text-lg font-semibold">
          {t("One click on the computer, only this once")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("VoiceStudio wants to hear it from the person at the computer before it gets the rest. After this, everything goes from here.")}</p>
      </div>
      <ol className="space-y-4">
        <Step number={1} title={t("Go to {name}. The window of VoiceStudio is open there.", { name })} />
        <Step number={2} title={t("Press “Install local runtime” in it")} />
      </ol>
      <p className="text-sm text-muted-foreground">{t("It then downloads a few gigabytes, which may take many minutes. This page notices it by itself.")}</p>
    </section>
  );
}
