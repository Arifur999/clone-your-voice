import { NoApiYet } from "@/components/shared/NoApiYet";
import { requireUser } from "@/lib/auth";
import { pickStart } from "@/lib/tts/pickStart";
import { listWorkspaces } from "@/services/connections.services";
import { listGenerations } from "@/services/generations.services";
import { DialogueForm } from "./DialogueForm";
import { HistoryList } from "@/components/shared/HistoryList";
import { SpeechForm } from "./SpeechForm";

export async function SpeechStudio({ kind }: { kind: "speech" | "dialogue" }) {
  const user = await requireUser();
  const [workspaces, generations] = await Promise.all([listWorkspaces(user), listGenerations(user)]);
  const Form = kind === "speech" ? SpeechForm : DialogueForm;

  return (
    <>
      {workspaces.length === 0 ? (
        <NoApiYet reason="Add a voice API to start. Fish Audio speaks Bangla, clones voices and has a free model." />
      ) : (
        <Form workspaces={workspaces} start={pickStart(workspaces, generations)} />
      )}
      <HistoryList
        generations={generations.filter((generation) => generation.kind === kind)}
        emptyText="Audio you generate is saved here, ready to play or download."
      />
    </>
  );
}
