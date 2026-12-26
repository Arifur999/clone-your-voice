import { deleteVoiceAction } from "@/app/_actions/voice.actions";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { Message } from "@/components/shared/Message";
import { VoiceSample } from "@/components/shared/VoiceSample";
import { Badge } from "@/components/ui/badge";
import type { Workspace } from "@/types/tts.types";

export function MyVoices({ workspaces }: { workspaces: Workspace[] }) {
  const mine = workspaces.flatMap(({ connection, voices }) => voices.filter((voice) => voice.isMine).map((voice) => ({ connection, voice })));

  return (
    <section aria-labelledby="my-voices-title" className="mt-10 space-y-3">
      <h2 id="my-voices-title" className="text-lg font-semibold">
        My voices
      </h2>
      {workspaces.map(({ connection, error }) => error && <Message key={connection.id} isError>{error}</Message>)}
      {mine.length === 0 ? (
        <p className="text-sm text-muted-foreground">Voices you clone appear here and in the voice list of every form.</p>
      ) : (
        <ul className="divide-y">
          {mine.map(({ connection, voice }) => (
            <li key={`${connection.id}:${voice.id}`} className="flex items-center gap-2 py-3">
              <div className="mr-auto min-w-0">
                <p className="truncate font-medium">{voice.name}</p>
                <p className="text-sm text-muted-foreground">{connection.name}</p>
              </div>
              {!voice.isReady && <Badge variant="secondary">Being prepared</Badge>}
              {voice.previewUrl && <VoiceSample url={voice.previewUrl} />}
              <DeleteButton
                label="Delete voice"
                title={`Delete ${voice.name}?`}
                consequence={`The voice is deleted from your ${connection.name} account and cannot be restored. Audio you already made with it stays.`}
                action={deleteVoiceAction.bind(null, { connectionId: connection.id, voiceId: voice.id })}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
