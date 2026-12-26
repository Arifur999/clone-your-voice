import { Download, Film } from "lucide-react";
import type { ReactNode } from "react";
import { deleteGenerationAction } from "@/app/_actions/speech.actions";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { Button } from "@/components/ui/button";
import type { Generation } from "@/types/tts.types";

// The browser loads every player's length up front, so older audio waits until it is played.
const PRELOADED_ITEMS = 10;

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });

// Sounds have no voice, and only speech is counted in characters.
const describe = ({ voiceName, connectionName, modelId, createdAt, characters }: Generation) =>
  [
    voiceName,
    `${connectionName} ${modelId}`,
    dateFormat.format(new Date(createdAt)),
    characters > 0 && `${characters.toLocaleString("en")} characters`,
  ]
    .filter(Boolean)
    .join(" · ");

function DownloadLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <Button asChild variant="outline" size="icon">
      <a href={`${href}?download`} aria-label={label} title={label}>
        {children}
      </a>
    </Button>
  );
}

export function HistoryList({ generations, emptyText }: { generations: Generation[]; emptyText: string }) {
  return (
    <section aria-labelledby="history-title" className="mt-10">
      <h2 id="history-title" className="text-lg font-semibold">
        Your audio
      </h2>
      {generations.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="mt-2 divide-y">
          {generations.map((generation, index) => (
            <li key={generation.id} className="space-y-3 py-5">
              <div>
                <p className="line-clamp-2 leading-relaxed break-words whitespace-pre-line">{generation.text}</p>
                <p className="mt-1 text-sm text-muted-foreground">{describe(generation)}</p>
              </div>
              {generation.hasVideo && (
                <video
                  controls
                  preload={index < PRELOADED_ITEMS ? "metadata" : "none"}
                  src={`/api/video/${generation.id}`}
                  className="max-h-96 w-full rounded-lg bg-muted"
                  aria-label="Dubbed video"
                />
              )}
              <div className="flex items-center gap-2">
                <audio
                  controls
                  preload={index < PRELOADED_ITEMS ? "metadata" : "none"}
                  src={`/api/audio/${generation.id}`}
                  className="h-10 min-w-0 flex-1"
                />
                <DownloadLink href={`/api/audio/${generation.id}`} label="Download MP3">
                  <Download aria-hidden="true" />
                </DownloadLink>
                {generation.hasVideo && (
                  <DownloadLink href={`/api/video/${generation.id}`} label="Download video">
                    <Film aria-hidden="true" />
                  </DownloadLink>
                )}
                <DeleteButton
                  label="Delete audio"
                  title="Delete this audio?"
                  consequence="It is removed from the app. Making it again uses your API again."
                  action={deleteGenerationAction.bind(null, generation.id)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
