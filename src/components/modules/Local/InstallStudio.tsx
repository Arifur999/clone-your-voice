"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import type { AppText } from "@/lib/i18n/text";
import type { Computer } from "@/lib/local/computer";
import { cn } from "@/lib/utils";
import { StudioDownload } from "./StudioDownload";

export function InstallStudio({ computer, hint }: { computer: Computer; hint: AppText }) {
  const t = useT();
  const router = useRouter();
  const [isChecking, startTransition] = useTransition();

  // Somebody who comes back to this page may have just opened VoiceStudio.
  useEffect(() => {
    const check = () => startTransition(() => router.refresh());
    window.addEventListener("focus", check);
    return () => window.removeEventListener("focus", check);
  }, [router]);

  return (
    <section aria-labelledby="install-title" className="space-y-4 rounded-lg border border-primary p-5">
      <h2 id="install-title" className="text-lg font-semibold">
        {t("Install VoiceStudio and open it")}
      </h2>
      <StudioDownload computer={computer}>
        <Button type="button" variant="outline" disabled={isChecking} onClick={() => startTransition(() => router.refresh())}>
          <RefreshCw className={cn(isChecking && "animate-spin")} aria-hidden="true" />
          {t("Check again")}
        </Button>
      </StudioDownload>
      <p className="text-sm text-muted-foreground">{t(hint)}</p>
    </section>
  );
}
