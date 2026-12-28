"use client";

import { ListChecks } from "lucide-react";
import { removeJobAction } from "@/app/_actions/computer.actions";
import { readDraftAction } from "@/app/_actions/dub.actions";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { SavedAt } from "@/components/shared/SavedAt";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/useAction";
import { useShowNewResults } from "@/hooks/useShowNewResults";
import { languageLabel } from "@/lib/languages";
import { IS_CLOUD, MAX_READINGS } from "@/lib/limits";
import type { DubDraft, RecordedLines } from "@/types/tts.types";

// Recordings that the linked computer has read. The user checks the lines before they are spoken.
export function DraftList({ drafts, onOpen }: { drafts: RecordedLines[]; onOpen: (draft: DubDraft) => void }) {
  const t = useT();
  const { run, isPending, problem } = useAction<DubDraft>();
  useShowNewResults(drafts.map(({ id }) => id));
  if (drafts.length === 0) return null;

  const describe = ({ name, languages }: Pick<RecordedLines, "name" | "languages">) =>
    languages ? t("{file}, {from} to {to}", { file: name, from: t(languageLabel(languages.from)), to: t(languageLabel(languages.to)) }) : name;

  return (
    <section aria-labelledby="drafts-title" className="mb-8 space-y-3 rounded-lg border border-primary p-4">
      <div className="space-y-1">
        <h2 id="drafts-title" className="font-semibold">
          {t("Read by your computer")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("Check the lines, then choose a voice.")} {IS_CLOUD ? t("A recording is kept here for one day.") : t("Only the newest {count} are kept.", { count: MAX_READINGS })}
        </p>
      </div>
      <ul className="space-y-2">
        {drafts.map(({ id, name, languages, sentAt }) => (
          <li key={id} id={id} className="flex flex-wrap items-center gap-2 border-t pt-2">
            <div className="min-w-32 flex-1 text-sm">
              <p className="break-words">{describe({ name, languages })}</p>
              <p className="text-muted-foreground">
                <SavedAt date={sentAt} />
              </p>
            </div>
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
