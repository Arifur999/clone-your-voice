import { HistoryList } from "@/components/shared/HistoryList";
import { LinkedComputerProvider } from "@/components/shared/LinkedComputer";
import { requireUser } from "@/lib/auth";
import { pickStart } from "@/lib/tts/pickStart";
import { withSamples } from "@/lib/tts/withSamples";
import { z } from "@/lib/zod";
import { listSpeakers } from "@/services/computerStudio.services";
import { listGenerations } from "@/services/generations.services";
import { listSamples } from "@/services/samples.services";
import { VoicePanel } from "./VoicePanel";

// The Use button of a saved voice opens /?api=<connection>&voice=<voice>.
const wantedVoiceSchema = z.object({ api: z.string(), voice: z.string() });

export async function PanelStudio({ searchParams }: { searchParams: Promise<unknown> }) {
  const user = await requireUser();
  const [workspaces, generations, samples] = await Promise.all([listSpeakers(user), listGenerations(user), listSamples(user)]);
  const wanted = wantedVoiceSchema.safeParse(await searchParams).data;
  const start = pickStart(workspaces, generations, wanted && { connectionId: wanted.api, voiceId: wanted.voice });

  return (
    <>
      <LinkedComputerProvider computer={workspaces.find(({ computer }) => computer)?.computer ?? null}>
        <VoicePanel key={wanted?.voice} workspaces={withSamples(workspaces, generations)} start={start} samples={samples} />
      </LinkedComputerProvider>
      <HistoryList generations={generations.filter(({ kind }) => kind === "speech")} emptyText="Audio you generate is saved here, ready to play, change or download." />
    </>
  );
}
