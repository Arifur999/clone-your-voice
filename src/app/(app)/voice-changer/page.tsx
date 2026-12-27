import { Suspense } from "react";
import { VoiceChangerForm } from "@/components/modules/VoiceChanger/VoiceChangerForm";
import { HistoryList } from "@/components/shared/HistoryList";
import { LinkedComputerProvider } from "@/components/shared/LinkedComputer";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { withSamples } from "@/lib/tts/withSamples";
import { readComputerView } from "@/services/computerStudio.services";
import { listApiOptions, listWorkspaces } from "@/services/connections.services";
import { listGenerations } from "@/services/generations.services";

export const generateMetadata = pageTitle("Voice changer");

async function VoiceChanger() {
  const user = await requireUser();
  const [changers, workspaces, generations, computer] = await Promise.all([
    listApiOptions(user, "changeVoice"),
    listWorkspaces(user),
    listGenerations(user),
    readComputerView(user),
  ]);

  return (
    <>
      {changers.length === 0 ? (
        <NoApiYet reason="The voice changer needs a fal.ai key. It is paid per use, about $0.02 a minute." />
      ) : workspaces.length === 0 ? (
        <NoApiYet reason="Add an API with voices too, such as Fish Audio or Google Gemini. The new voice comes from there." />
      ) : (
        <LinkedComputerProvider computer={computer}>
          <VoiceChangerForm changers={changers} workspaces={withSamples(workspaces, generations)} />
        </LinkedComputerProvider>
      )}
      <HistoryList generations={generations.filter(({ kind }) => kind === "changed")} emptyText="Recordings with a changed voice are saved here." />
    </>
  );
}

export default function VoiceChangerPage() {
  return (
    <>
      <PageHeader title="Voice changer" description="Say it yourself and hear it in another voice, with your own tone and timing." />
      <Suspense fallback={<PageSkeleton />}>
        <VoiceChanger />
      </Suspense>
    </>
  );
}
