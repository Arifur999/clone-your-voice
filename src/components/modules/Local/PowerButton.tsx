"use client";

import { LoaderCircle, Power } from "lucide-react";
import { setStudioAction } from "@/app/_actions/computer.actions";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { useQuickAction } from "@/hooks/useQuickAction";
import type { ComputerView } from "@/types/computer.types";

// Turns VoiceStudio on the linked computer on and off.
export function PowerButton({ computer: { studio, isOnline } }: { computer: ComputerView }) {
  const t = useT();
  const { run, isPending } = useQuickAction();
  if (studio === "missing" || studio === "setup" || !studio) return null;

  const isOn = studio === "on";
  const isStarting = studio === "starting";
  return (
    <Button type="button" variant={isOn ? "outline" : "default"} disabled={isPending || isStarting || !isOnline} onClick={() => run(() => setStudioAction(isOn ? "stop" : "start"))}>
      {isPending || isStarting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Power aria-hidden="true" />}
      {t(isOn ? "Turn VoiceStudio off" : "Turn VoiceStudio on")}
    </Button>
  );
}
