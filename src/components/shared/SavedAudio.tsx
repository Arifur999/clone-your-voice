"use client";

import { Download } from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";

export function DownloadLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <Button asChild variant="outline" size="icon">
      <a href={`${href}?download`} aria-label={label} title={label}>
        {children}
      </a>
    </Button>
  );
}

interface SavedAudioProps {
  id: string;
  // The browser then loads its length up front.
  isPreloaded?: boolean;
  // More buttons, after the download.
  children?: ReactNode;
}

export function SavedAudio({ id, isPreloaded = true, children }: SavedAudioProps) {
  const t = useT();
  const url = `/api/audio/${id}`;

  return (
    // The id is for useShowNewAudio.
    <div id={id} className="flex items-center gap-2">
      <audio controls preload={isPreloaded ? "metadata" : "none"} src={url} className="h-10 min-w-0 flex-1" />
      <DownloadLink href={url} label={t("Download MP3")}>
        <Download aria-hidden="true" />
      </DownloadLink>
      {children}
    </div>
  );
}
