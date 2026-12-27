"use client";

import { LoaderCircle, Monitor, Power, Unlink } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { powerStudioAction, unlinkComputerAction } from "@/app/_actions/computer.actions";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { useComputer } from "@/hooks/useComputer";
import { useQuickAction } from "@/hooks/useQuickAction";
import { describeComputer } from "@/lib/computer/describeComputer";
import { cn } from "@/lib/utils";
import type { ComputerView } from "@/types/computer.types";
import { ComputerFacts } from "./ComputerFacts";

function PowerButton({ studio, isReady }: { studio: ComputerView["studio"]; isReady: boolean }) {
  const t = useT();
  const { run, isPending } = useQuickAction();
  if (studio === "missing" || !studio) return null;

  const isOn = studio === "on";
  const isStarting = studio === "starting";
  return (
    <Button type="button" variant={isOn ? "outline" : "default"} disabled={isPending || isStarting || !isReady} onClick={() => run(() => powerStudioAction(isOn ? "stop" : "start"))}>
      {isPending || isStarting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Power aria-hidden="true" />}
      {t(isOn ? "Turn VoiceStudio off" : "Turn VoiceStudio on")}
    </Button>
  );
}

// The computer that this website speaks with. `children` is what VoiceStudio on it can do.
export function LinkedComputer({ computer: given, children }: { computer: ComputerView; children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const { computer, isSilent } = useComputer(given, {
    isNeeded: true,
    onChange: (before, after) => {
      const isSame = after && before.isOnline === after.isOnline && before.studio === after.studio && Boolean(before.facts) === Boolean(after.facts);
      if (!isSame) router.refresh();
    },
  });
  const { connection, power } = describeComputer(computer, isSilent);

  return (
    <div className="space-y-8">
      <section aria-labelledby="computer-title" className="space-y-5 rounded-lg border p-5">
        <div className="flex flex-wrap items-start gap-3">
          <Monitor className={cn("mt-1 size-5 shrink-0", computer.isOnline ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
          <div className="mr-auto min-w-0" role="status">
            <h2 id="computer-title" className="text-lg font-semibold break-words">
              {t(connection)}
            </h2>
            {power && <p className="text-sm text-muted-foreground">{t(power)}</p>}
          </div>
          <div className="flex gap-2">
            <PowerButton studio={computer.studio} isReady={computer.isOnline} />
            <DeleteButton
              label={t("Disconnect")}
              title={t("Disconnect {name}?", { name: computer.name })}
              consequence={t("This website can no longer use it. Nothing on the computer is deleted, and you can link it again with a new code.")}
              action={unlinkComputerAction}
              icon={<Unlink aria-hidden="true" />}
            />
          </div>
        </div>
        {computer.facts && <ComputerFacts computer={computer.facts} />}
        {computer.studio === "on" && (
          <p className="text-sm text-muted-foreground">
            {t("VoiceStudio needs much memory. After 10 minutes without work it closes by itself, unless its window is open on the computer.")}
          </p>
        )}
      </section>
      {children}
    </div>
  );
}
