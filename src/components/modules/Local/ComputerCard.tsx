"use client";

import { Monitor, Unlink } from "lucide-react";
import { useRouter } from "next/navigation";
import { unlinkComputerAction } from "@/app/_actions/computer.actions";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { useT } from "@/components/shared/Language";
import { useComputer } from "@/hooks/useComputer";
import { useDesktop } from "@/hooks/useDesktop";
import { describeComputer } from "@/lib/computer/describeComputer";
import { tellDesktop } from "@/lib/desktop/bridge";
import { cn } from "@/lib/utils";
import type { ComputerView } from "@/types/computer.types";
import { ComputerFacts } from "./ComputerFacts";
import { PowerButton } from "./PowerButton";

// What the pages look different for.
const toState = ({ isOnline, studio, facts, folders, install, hasOldHelper }: ComputerView) => JSON.stringify([isOnline, studio, facts !== null, folders, install, hasOldHelper]);

interface ComputerCardProps {
  computer: ComputerView;
  // False on the pages that are about something else.
  hasDetails?: boolean;
}

// The computer that this website speaks with. It keeps the computer awake, and the page up to
// date with what happens there.
export function ComputerCard({ computer: given, hasDetails = false }: ComputerCardProps) {
  const t = useT();
  const router = useRouter();
  const { computer, isSilent } = useComputer(given, {
    isNeeded: true,
    onChange: (before, after) => {
      if (!after || toState(before) !== toState(after)) router.refresh();
    },
  });
  const { connection, power } = describeComputer(computer, isSilent);
  const desktop = useDesktop();
  // This page is open in the app on that computer.
  const startsWithWindows = desktop?.computerId === computer.id ? desktop.startsWithWindows : null;

  return (
    <section aria-labelledby="computer-title" className={cn("space-y-5 rounded-lg border", hasDetails ? "p-5" : "px-4 py-3")}>
      <div className="flex flex-wrap items-center gap-3">
        <Monitor className={cn("size-5 shrink-0", computer.isOnline ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
        <div className="mr-auto min-w-0 flex-1 basis-48" role="status">
          <h2 id="computer-title" className="font-semibold break-words">
            {t(connection)}
          </h2>
          {power && <p className="text-sm text-muted-foreground">{t(power)}</p>}
        </div>
        <div className="flex gap-2">
          <PowerButton computer={computer} />
          {hasDetails && (
            <DeleteButton
              label={t("Disconnect")}
              title={t("Disconnect {name}?", { name: computer.name })}
              consequence={t("This website can no longer use it, and what it is still working on is cancelled. Nothing on the computer is deleted, and you can connect it again at any time.")}
              action={unlinkComputerAction}
              icon={<Unlink aria-hidden="true" />}
            />
          )}
        </div>
      </div>
      {hasDetails && computer.facts && <ComputerFacts computer={computer.facts} />}
      {hasDetails && startsWithWindows !== null && (
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={startsWithWindows}
            onChange={(event) => tellDesktop({ type: "start-with-windows", isOn: event.target.checked })}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          {t("Start this app with Windows, so the computer can always be reached")}
        </label>
      )}
      {hasDetails && computer.studio === "on" && (
        <p className="text-sm text-muted-foreground">
          {t("VoiceStudio needs much memory. After 10 minutes without work it closes by itself, unless its window is open on the computer.")}
        </p>
      )}
    </section>
  );
}
