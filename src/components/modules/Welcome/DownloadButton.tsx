"use client";

import { Download } from "lucide-react";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { HELPER, HELPER_FILE } from "@/lib/computer/helperVersion";

export const APP_MEGABYTES = (HELPER.bytes / 1_000_000).toFixed(1);

export function DownloadButton() {
  const t = useT();

  return (
    <Button asChild size="lg">
      <a href={HELPER_FILE} download>
        <Download aria-hidden="true" />
        {t("Download for Windows")}
      </a>
    </Button>
  );
}
