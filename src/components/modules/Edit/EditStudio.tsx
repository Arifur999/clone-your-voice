import Link from "next/link";
import { HistoryList } from "@/components/shared/HistoryList";
import { T } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { SPEED } from "@/lib/limits";
import { guessLanguage } from "@/lib/tts/guessLanguage";
import { pickStart } from "@/lib/tts/pickStart";
import { withSamples } from "@/lib/tts/withSamples";
import { listSpeakers } from "@/services/computerStudio.services";
import { listGenerations, readEditable } from "@/services/generations.services";
import { EditForm } from "./EditForm";

export async function EditStudio({ params }: { params: Promise<{ id: string }> }) {
  const [user, { id }] = await Promise.all([requireUser(), params]);
  const [workspaces, generations, audio] = await Promise.all([listSpeakers(user), listGenerations(user), readEditable(user, id)]);
  if (!audio) {
    return (
      <div className="space-y-4 rounded-lg border p-5">
        <p>
          <T text="This audio is no longer there, or it is from before parts could be changed." />
        </p>
        <Button asChild>
          <Link href="/">
            <T text="Voice panel" />
          </Link>
        </Button>
      </div>
    );
  }

  const { setup, parts, firstId } = audio;
  const isHere = workspaces.some(({ connection }) => connection.id === setup.connectionId);
  const start = {
    ...pickStart(workspaces, generations),
    ...(isHere && { connectionId: setup.connectionId, modelId: setup.modelId, voiceId: parts[0]?.voiceId ?? "" }),
    language: setup.language ?? guessLanguage(parts[0]?.text ?? ""),
    speed: setup.speed ?? SPEED.normal,
  };
  const versions = generations.filter((item) => item.id !== id && (item.id === firstId || item.speech?.versionOf === firstId));

  return (
    <>
      <EditForm key={id} audio={audio} workspaces={withSamples(workspaces, generations)} start={start} />
      <HistoryList title="Other versions" generations={versions} emptyText="Every new version appears here, and none replaces another." />
    </>
  );
}
