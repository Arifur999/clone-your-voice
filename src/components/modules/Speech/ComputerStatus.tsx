"use client";

import { Monitor, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { cancelSpeechAction } from "@/app/_actions/computer.actions";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Button } from "@/components/ui/button";
import { useComputer } from "@/hooks/useComputer";
import { useQuickAction } from "@/hooks/useQuickAction";
import { describeComputer } from "@/lib/computer/describeComputer";
import type { ComputerView, SpeechJob } from "@/types/computer.types";

const isOpen = ({ problem }: SpeechJob) => !problem;

const describeProgress = ({ done, total }: SpeechJob, isNow: boolean, t: ReturnType<typeof useT>) => {
  if (!isNow) return t("Waiting for its turn");
  return total === 1 ? t("Making the audio...") : t("Making part {part} of {total}", { part: done + 1, total });
};

function JobRow({ job, isNow, onRemove, isPending }: { job: SpeechJob; isNow: boolean; onRemove: () => void; isPending: boolean }) {
  const t = useT();
  const label = t(job.problem ? "Close this message" : "Cancel");

  return (
    <li className="flex items-start gap-3 border-t pt-3">
      <div className="min-w-0 flex-1 space-y-2">
        <p className="truncate text-sm">{job.text}</p>
        {job.problem ? (
          <Message isError>{t(job.problem)}</Message>
        ) : (
          <>
            <ProgressBar label={job.text} percent={Math.round((job.done / job.total) * 100)} />
            <p className="text-sm text-muted-foreground tabular-nums">
              {describeProgress(job, isNow, t)}
            </p>
          </>
        )}
      </div>
      <Button type="button" variant="ghost" size="icon-sm" disabled={isPending} onClick={onRemove} aria-label={label} title={label}>
        <X aria-hidden="true" />
      </Button>
    </li>
  );
}

interface ComputerStatusProps {
  computer: ComputerView;
  // True when the form speaks with this computer.
  isChosen: boolean;
}

// How the linked computer is doing, and the texts it still has to speak.
export function ComputerStatus({ computer: given, isChosen }: ComputerStatusProps) {
  const t = useT();
  const router = useRouter();
  const { run, isPending } = useQuickAction();

  const { computer, isSilent } = useComputer(given, {
    isNeeded: isChosen,
    onChange: (before, after) => {
      const left = after?.jobs.filter(isOpen).map(({ id }) => id) ?? [];
      const ended = before.jobs.filter((job) => isOpen(job) && !left.includes(job.id));
      if (after && ended.length === 0) return;
      // One that stopped is still in the list, with the reason.
      if (!isPending && after && ended.some(({ id }) => !after.jobs.some((job) => job.id === id))) toast.success(t("Audio ready"));
      router.refresh();
    },
  });

  // The voices and models are asked again when somebody comes back after a while.
  const hasAsked = useRef(false);
  const isOutdated = isChosen && computer.isOnline && computer.studio === "on" && !computer.hasFreshLists;
  useEffect(() => {
    if (!isOutdated || hasAsked.current) return;
    hasAsked.current = true;
    void fetch("/api/computer/lists", { method: "POST" }).then(
      ({ ok }) => ok && router.refresh(),
      () => undefined,
    );
  }, [isOutdated, router]);

  if (!isChosen && computer.jobs.length === 0) return null;
  const { connection, power } = describeComputer(computer, isSilent);
  const now = computer.isOnline && computer.studio === "on" ? computer.jobs.find(isOpen)?.id : undefined;

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex items-start gap-3" role="status">
        <Monitor className={computer.isOnline ? "mt-0.5 size-5 shrink-0 text-primary" : "mt-0.5 size-5 shrink-0 text-muted-foreground"} aria-hidden="true" />
        <div className="min-w-0 text-sm">
          <p className="font-medium break-words">{t(connection)}</p>
          {power && <p className="text-muted-foreground">{t(power)}</p>}
          {(isSilent || computer.studio === "missing" || computer.studio === "broken") && (
            <Link href="/local" className="text-primary underline underline-offset-4">
              {t("Open the page On your computer")}
            </Link>
          )}
        </div>
      </div>
      {computer.jobs.length > 0 && (
        <ul className="space-y-3">
          {computer.jobs.map((job) => (
            <JobRow key={job.id} job={job} isNow={job.id === now} isPending={isPending} onRemove={() => run(() => cancelSpeechAction(job.id))} />
          ))}
        </ul>
      )}
    </div>
  );
}
