import { NoApiYet } from "@/components/shared/NoApiYet";
import { requireUser } from "@/lib/auth";
import { pickStart } from "@/lib/tts/pickStart";
import { withSamples } from "@/lib/tts/withSamples";
import { z } from "@/lib/zod";
import { listWorkspaces } from "@/services/connections.services";
import { listGenerations } from "@/services/generations.services";
import { DialogueForm } from "./DialogueForm";
import { HistoryList } from "@/components/shared/HistoryList";
import { SpeechForm } from "./SpeechForm";

const wantedVoiceSchema = z.object({ api: z.string(), voice: z.string() });

interface SpeechStudioProps {
  kind: "speech" | "dialogue";
  searchParams?: Promise<unknown>;
}

export async function SpeechStudio({ kind, searchParams }: SpeechStudioProps) {
  const user = await requireUser();
  const [workspaces, generations] = await Promise.all([listWorkspaces(user), listGenerations(user)]);
  const wanted = wantedVoiceSchema.safeParse(await searchParams).data;
  const start = pickStart(workspaces, generations, wanted && { connectionId: wanted.api, voiceId: wanted.voice });
  const Form = kind === "speech" ? SpeechForm : DialogueForm;

  return (
    <>
      {workspaces.length === 0 ? (
        <NoApiYet reason="Add a voice API to start. Fish Audio speaks Bangla, clones voices and has a free model." hasLocalModels />
      ) : (
        <Form key={wanted?.voice} workspaces={withSamples(workspaces, generations)} start={start} />
      )}
      <HistoryList
        generations={generations.filter((generation) => generation.kind === kind)}
        emptyText="Audio you generate is saved here, ready to play or download."
      />
    </>
  );
}
