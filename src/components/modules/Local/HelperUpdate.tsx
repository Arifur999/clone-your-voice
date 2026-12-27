"use client";

import { Download } from "lucide-react";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { HELPER_FILE } from "@/lib/computer/helperVersion";

// For a computer whose helper cannot do everything that this website can.
export function HelperUpdate() {
  const t = useT();
  return (
    <div className="space-y-4 rounded-lg border border-primary p-5">
      <div className="space-y-1">
        <p className="font-medium">{t("There is a newer version of the app Voice TTS")}</p>
        <p className="text-sm text-muted-foreground">{t("Download it on that computer and open the file. It takes the place of the old one, and the computer stays linked.")}</p>
      </div>
      <Button asChild>
        <a href={HELPER_FILE} download>
          <Download aria-hidden="true" />
          {t("Download the new version")}
        </a>
      </Button>
    </div>
  );
}
