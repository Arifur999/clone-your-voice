import { HistoryList } from "@/components/shared/HistoryList";
import { requireUser } from "@/lib/auth";
import { pickStart } from "@/lib/tts/pickStart";
import { withSamples } from "@/lib/tts/withSamples";
import { listSpeakers } from "@/services/computerStudio.services";
import { listGenerations } from "@/services/generations.services";
import { DialogueForm } from "./DialogueForm";

export async function DialogueStudio() {
  const user = await requireUser();
  const [workspaces, generations] = await Promise.all([listSpeakers(user), listGenerations(user)]);

  return (
    <>
      <DialogueForm workspaces={withSamples(workspaces, generations)} start={pickStart(workspaces, generations)} />
      <HistoryList generations={generations.filter(({ kind }) => kind === "dialogue")} emptyText="Audio you generate is saved here, ready to play, change or download." />
    </>
  );
}
