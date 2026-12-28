"use client";

import { Monitor, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { removeJobAction } from "@/app/_actions/computer.actions";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Button } from "@/components/ui/button";
import { useComputer } from "@/hooks/useComputer";
import { useQuickAction } from "@/hooks/useQuickAction";
import { describeComputer } from "@/lib/computer/describeComputer";
import { isOpen } from "@/lib/computer/isOpen";
import type { AppText } from "@/lib/i18n/text";
import type { ComputerJob, ComputerView } from "@/types/computer.types";

const DONE_TEXTS = { audio: "Audio ready", text: "Text ready", lines: "Lines ready to check", dub: "Dub ready" } as const satisfies Record<ComputerJob["makes"], AppText>;

const describeProgress = ({ makes, done, total, clone, savingAt }: ComputerJob, isNow: boolean, t: ReturnType<typeof useT>) => {
  if (savingAt !== null) return t("Putting everything together...");
  if (!isNow) return t("Waiting for its turn");
  if (makes === "lines") return t("Reading the recording, step {done} of {total}", { done: done + 1, total });
  if (makes === "text") return t("Listening, step {done} of {total}", { done: done + 1, total });
  if (clone && !clone.voiceId) return t("Making your voice...");
  return total === 1 || clone ? t("Making the audio...") : t("Making part {part} of {total}", { part: done + 1, total });
};

function JobRow({ job, isNow, onRemove, isPending }: { job: ComputerJob; isNow: boolean; onRemove: () => void; isPending: boolean }) {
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
  // True when the form uses this computer.
  isChosen: boolean;
  // Why the form needs a speech-to-text model on it. Null when it does not.
  listensFor?: AppText | null;
}

// How the linked computer is doing, and what it still has to make.
export function ComputerStatus({ computer: given, isChosen, listensFor = null }: ComputerStatusProps) {
  const t = useT();
  const router = useRouter();
  const { run, isPending } = useQuickAction();

  const { computer, isSilent } = useComputer(given, {
    isNeeded: isChosen,
    onChange: (before, after) => {
      const left = after?.jobs.filter(isOpen).map(({ id }) => id) ?? [];
      const ended = before.jobs.filter((job) => isOpen(job) && !left.includes(job.id));
      if (after && ended.length === 0 && after.madeAt === before.madeAt) return;
      // One that stopped is still in the list, with the reason.
      const finished = after && ended.find(({ id }) => !after.jobs.some((job) => job.id === id && job.problem));
      if (finished && !isPending) toast.success(t(finished.clone ? "Your voice is ready" : DONE_TEXTS[finished.makes]));
      router.refresh();
    },
  });

  // The voices and models are asked again when somebody comes back after a while, and when the
  // computer could not make something.
  const hasAsked = useRef(false);
  const lack = computer.canListen ? null : listensFor;
  const isOutdated = isChosen && computer.isOnline && computer.studio === "on" && (!computer.hasFreshLists || lack !== null);
  useEffect(() => {
    const isAsked = hasAsked.current;
    hasAsked.current = isOutdated;
    if (!isOutdated || isAsked) return;
    void fetch("/api/computer/lists", { method: "POST" }).then(
      ({ ok }) => ok && router.refresh(),
      () => undefined,
    );
  }, [isOutdated, router]);

  const jobs = computer.jobs.filter(({ isFinished }) => !isFinished);
  if (!isChosen && jobs.length === 0) return null;
  const { connection, power } = describeComputer(computer, isSilent);
  const now = computer.isOnline && computer.studio === "on" ? jobs.find(isOpen)?.id : undefined;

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
      {isChosen && lack && (
        <Message>
          {t(lack)} <Link href="/local/listening">{t("Download it on the page On your computer")}</Link>
        </Message>
      )}
      {jobs.length > 0 && (
        <ul className="space-y-3">
          {jobs.map((job) => (
            <JobRow key={job.id} job={job} isNow={job.id === now} isPending={isPending} onRemove={() => run(() => removeJobAction(job.id))} />
          ))}
        </ul>
      )}
    </div>
  );
}
