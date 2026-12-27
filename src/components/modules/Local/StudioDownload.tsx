"use client";

import { Download, ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import type { Computer } from "@/lib/local/computer";
import { installerFor } from "@/lib/local/installer";
import { VOICE_STUDIO } from "@/lib/local/models";

// Downloads the installer that fits the computer. `children` are more buttons next to it.
export function StudioDownload({ computer, children }: { computer: Computer; children?: ReactNode }) {
  const t = useT();
  const installer = installerFor(computer);

  return (
    <>
      <p className="text-sm text-muted-foreground">
        {t("A free app that runs the models. With its first models it needs about {gigabytes} GB of disk space.", { gigabytes: VOICE_STUDIO.diskGb })}{" "}
        {t("If you have it already, open it.")}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild>
          {installer ? (
            <a href={`/api/voicestudio/${installer.file}`}>
              <Download aria-hidden="true" />
              {t("Download VoiceStudio ({megabytes} MB)", { megabytes: installer.megabytes })}
            </a>
          ) : (
            <a href={VOICE_STUDIO.download} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden="true" />
              {t("Download VoiceStudio")}
            </a>
          )}
        </Button>
        {children}
      </div>
      {installer && (
        <p className="text-sm text-muted-foreground">
          {t("The download starts right away. Then open the file, install it and open VoiceStudio.")}{" "}
          <a href={VOICE_STUDIO.download} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
            {t("Other files")}
          </a>
        </p>
      )}
    </>
  );
}
