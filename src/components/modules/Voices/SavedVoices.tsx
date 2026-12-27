"use client";

import { Bookmark, BookmarkCheck } from "lucide-react";
import Link from "next/link";
import { deleteVoiceAction, forgetVoiceAction, saveVoiceAction } from "@/app/_actions/voice.actions";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { VoiceSample } from "@/components/shared/VoiceSample";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useQuickAction } from "@/hooks/useQuickAction";
import { PROVIDERS } from "@/lib/providers/catalog";
import type { PublicConnection, Voice, Workspace } from "@/types/tts.types";

interface OwnVoice {
  connection: PublicConnection;
  voice: Voice;
}

function BookmarkButton({ connection, voice }: OwnVoice) {
  const t = useT();
  const { run, isPending } = useQuickAction();
  const ids = { connectionId: connection.id, voiceId: voice.id };
  const label = t(voice.isSaved ? "Remove from saved voices" : "Save voice");

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      disabled={isPending}
      aria-label={label}
      title={label}
      onClick={() => run(() => (voice.isSaved ? forgetVoiceAction(ids) : saveVoiceAction({ ...ids, name: voice.name.slice(0, 60) })))}
    >
      {voice.isSaved ? <BookmarkCheck className="text-primary" aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
    </Button>
  );
}

function VoiceList({ items }: { items: OwnVoice[] }) {
  const t = useT();

  return (
    <ul className="divide-y">
      {items.map(({ connection, voice }) => (
        <li key={`${connection.id}:${voice.id}`} className="flex flex-wrap items-center gap-2 py-3">
          <div className="min-w-40 flex-1">
            <p className="truncate font-medium">{voice.name}</p>
            <p className="text-sm text-muted-foreground">{connection.name}</p>
          </div>
          {voice.isReady ? (
            <Button asChild>
              <Link href={{ pathname: "/", query: { api: connection.id, voice: voice.id } }} aria-label={t("Use {name}", { name: voice.name })}>
                {t("Use")}
              </Link>
            </Button>
          ) : (
            <Badge variant="secondary">{t("Being prepared")}</Badge>
          )}
          {voice.previewUrl && <VoiceSample url={voice.previewUrl} />}
          <BookmarkButton connection={connection} voice={voice} />
          <DeleteButton
            label={t("Delete voice")}
            title={t("Delete {name}?", { name: voice.name })}
            consequence={t(
              PROVIDERS[connection.provider].isOnThisComputer
                ? "The voice is deleted from {api} and cannot be restored. Audio you already made with it stays."
                : "The voice is deleted from your {api} account and cannot be restored. Audio you already made with it stays.",
              { api: connection.name },
            )}
            action={deleteVoiceAction.bind(null, { connectionId: connection.id, voiceId: voice.id })}
          />
        </li>
      ))}
    </ul>
  );
}

export function SavedVoices({ workspaces }: { workspaces: Workspace[] }) {
  const t = useT();
  const mine = workspaces.flatMap(({ connection, voices }) => voices.filter((voice) => voice.isMine).map((voice) => ({ connection, voice })));
  const saved = mine.filter(({ voice }) => voice.isSaved);
  const others = mine.filter(({ voice }) => !voice.isSaved);

  return (
    <section aria-labelledby="saved-voices-title" className="mt-10 space-y-3">
      <h2 id="saved-voices-title" className="text-lg font-semibold">
        {t("Saved voices")}
      </h2>
      {workspaces.map(({ connection, error }) => error && <Message key={connection.id} isError>{t(error)}</Message>)}
      {saved.length > 0 ? (
        <VoiceList items={saved} />
      ) : (
        <p className="text-sm text-muted-foreground">{t("Save a voice you cloned and it stays here, ready for any text.")}</p>
      )}
      {others.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">{t("Cloned but not saved ({count})", { count: others.length })}</summary>
          <VoiceList items={others} />
        </details>
      )}
    </section>
  );
}
