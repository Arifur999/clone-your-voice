"use client";

import { Film, Pencil } from "lucide-react";
import Link from "next/link";
import { deleteGenerationAction } from "@/app/_actions/speech.actions";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { useLanguage, useT } from "@/components/shared/Language";
import { DownloadLink, SavedAudio } from "@/components/shared/SavedAudio";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/i18n/language";
import type { AppText } from "@/lib/i18n/text";
import { modelName } from "@/lib/providers/catalog";
import type { Generation } from "@/types/tts.types";

// The browser loads every player's length up front, so older audio waits until it is played.
const PRELOADED_ITEMS = 10;

function SavedAt({ date }: { date: string }) {
  const { language } = useLanguage();
  // The server and the browser may write a Bangla date a little differently.
  return (
    <time dateTime={date} suppressHydrationWarning>
      {formatDate(date, language)}
    </time>
  );
}

// Who said what is not known of a dialogue from before the app kept the parts.
const canChange = ({ kind, speech }: Generation) => kind === "speech" || speech !== null;

interface HistoryListProps {
  title?: AppText;
  generations: Generation[];
  emptyText: AppText;
}

export function HistoryList({ title = "Your audio", generations, emptyText }: HistoryListProps) {
  const t = useT();

  return (
    <section aria-labelledby="history-title" className="mt-10">
      <h2 id="history-title" className="text-lg font-semibold">
        {t(title)}
      </h2>
      {generations.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{t(emptyText)}</p>
      ) : (
        <ul className="mt-2 divide-y">
          {generations.map((generation, index) => (
            <li key={generation.id} className="space-y-3 py-5">
              <div>
                <p className="line-clamp-2 leading-relaxed break-words whitespace-pre-line">{generation.text}</p>
                {/* Sounds have no voice, and only speech is counted in characters. */}
                <p className="mt-1 text-sm text-muted-foreground">
                  {generation.voiceName && `${generation.voiceName} · `}
                  {`${generation.connectionName}, ${modelName(generation.modelId)} · `}
                  <SavedAt date={generation.createdAt} />
                  {generation.characters > 0 && ` · ${t("{count} characters", { count: generation.characters })}`}
                </p>
              </div>
              {generation.hasVideo && (
                <video
                  controls
                  preload={index < PRELOADED_ITEMS ? "metadata" : "none"}
                  src={`/api/video/${generation.id}`}
                  className="max-h-96 w-full rounded-lg bg-muted"
                  aria-label={t("Dubbed video")}
                />
              )}
              <SavedAudio id={generation.id} isPreloaded={index < PRELOADED_ITEMS}>
                {generation.hasVideo && (
                  <DownloadLink href={`/api/video/${generation.id}`} label={t("Download video")}>
                    <Film aria-hidden="true" />
                  </DownloadLink>
                )}
                {canChange(generation) && (
                  <Button asChild variant="outline" size="icon">
                    <Link href={`/edit/${generation.id}`} aria-label={t("Change audio")} title={t("Change audio")}>
                      <Pencil aria-hidden="true" />
                    </Link>
                  </Button>
                )}
                <DeleteButton
                  label={t("Delete audio")}
                  title={t("Delete this audio?")}
                  consequence={t("It is removed from the app. Making it again uses your API again.")}
                  action={deleteGenerationAction.bind(null, generation.id)}
                />
              </SavedAudio>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
