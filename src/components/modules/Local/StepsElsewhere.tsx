"use client";

import { ExternalLink } from "lucide-react";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { VOICE_STUDIO } from "@/lib/local/models";
import { Step } from "./Step";

const APP_GUIDE = "https://github.com/Arifur999/clone-your-voice#run-it";

// How to get the models when this page cannot reach the user's computer.
export function StepsElsewhere() {
  const t = useT();

  return (
    <ol className="space-y-6">
      <Step number={1} title={t("Install VoiceStudio and open it")}>
        <Button asChild variant="outline">
          <a href={VOICE_STUDIO.download} target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden="true" />
            {t("Download VoiceStudio")}
          </a>
        </Button>
      </Step>
      <Step number={2} title={t("Run this app on the same computer")}>
        <Button asChild variant="outline">
          <a href={APP_GUIDE} target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden="true" />
            {t("How to run it")}
          </a>
        </Button>
      </Step>
      <Step number={3} title={t("Open this page there. It downloads the model and sets it up.")} />
    </ol>
  );
}
