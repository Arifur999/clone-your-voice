"use client";

import { AppWindow, LoaderCircle } from "lucide-react";
import { setStudioAction } from "@/app/_actions/computer.actions";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { useQuickAction } from "@/hooks/useQuickAction";

// Opens VoiceStudio's own window, for somebody who sits at that computer.
export function OpenStudio({ name }: { name: string }) {
  const t = useT();
  const { run, isPending } = useQuickAction();

  return (
    <div className="flex flex-col gap-3 rounded-lg border p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p className="font-medium">{t("VoiceStudio itself")}</p>
        <p className="text-sm text-muted-foreground">{t("Its own window has more, such as music and live dictation. It opens on {name}.", { name })}</p>
      </div>
      <Button type="button" variant="outline" className="shrink-0" disabled={isPending} onClick={() => run(() => setStudioAction("open"))}>
        {isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <AppWindow aria-hidden="true" />}
        {t("Open VoiceStudio")}
      </Button>
    </div>
  );
}
