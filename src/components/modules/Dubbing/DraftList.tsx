"use client";

import { ListChecks } from "lucide-react";
import { removeJobAction } from "@/app/_actions/computer.actions";
import { readDraftAction } from "@/app/_actions/dub.actions";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/useAction";
import { useShowNewResults } from "@/hooks/useShowNewResults";
import { IS_CLOUD } from "@/lib/limits";
import type { ComputerJob } from "@/types/computer.types";
import type { DubDraft } from "@/types/tts.types";

// Recordings that the linked computer has read. The user checks the lines before they are spoken.
export function DraftList({ jobs, onOpen }: { jobs: ComputerJob[]; onOpen: (draft: DubDraft) => void }) {
  const t = useT();
  const { run, isPending, problem } = useAction<DubDraft>();
  const drafts = jobs.filter(({ makes, isFinished }) => makes === "lines" && isFinished).reverse();
  useShowNewResults(drafts.map(({ id }) => id));
  if (drafts.length === 0) return null;

  return (
    <section aria-labelledby="drafts-title" className="mb-8 space-y-3 rounded-lg border border-primary p-4">
      <div className="space-y-1">
        <h2 id="drafts-title" className="font-semibold">
          {t("Read by your computer")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("Check the lines, then choose a voice.")} {IS_CLOUD && t("A recording is kept here for one day.")}
        </p>
      </div>
      <ul className="space-y-2">
        {drafts.map(({ id, text: name }) => (
          <li key={id} id={id} className="flex flex-wrap items-center gap-2 border-t pt-2">
            <span className="min-w-32 flex-1 text-sm break-all">{name}</span>
            <Button type="button" disabled={isPending} onClick={() => run(async () => readDraftAction(id), ({ data }) => data && onOpen(data))}>
              <ListChecks aria-hidden="true" />
              {t("Check the lines")}
            </Button>
            <DeleteButton
              label={t("Delete lines")}
              title={t("Delete these lines?")}
              consequence={t("The lines of {name} are gone then. Your recording stays where it is.", { name })}
              action={() => removeJobAction(id)}
            />
          </li>
        ))}
      </ul>
      {problem && <Message isError>{t(problem.message)}</Message>}
    </section>
  );
}
