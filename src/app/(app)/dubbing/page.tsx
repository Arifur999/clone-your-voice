import { Suspense } from "react";
import { DubbingStudio } from "@/components/modules/Dubbing/DubbingStudio";
import { HistoryList } from "@/components/shared/HistoryList";
import { LinkedComputerProvider } from "@/components/shared/LinkedComputer";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { pickStart } from "@/lib/tts/pickStart";
import { withSamples } from "@/lib/tts/withSamples";
import { readComputerView } from "@/services/computerStudio.services";
import { listConnectionsFor, listWorkspaces } from "@/services/connections.services";
import { listGenerations } from "@/services/generations.services";

export const generateMetadata = pageTitle("Dubbing");

async function Dubbing() {
  const user = await requireUser();
  const [workspaces, transcribers, translators, generations, computer] = await Promise.all([
    listWorkspaces(user),
    listConnectionsFor(user, "transcribe"),
    listConnectionsFor(user, "translate"),
    listGenerations(user),
    readComputerView(user),
  ]);

  return (
    <>
      {workspaces.length === 0 || transcribers.length === 0 ? (
        <NoApiYet reason="Add an API first. Google Gemini alone can do every step: listen, translate and speak." />
      ) : (
        <LinkedComputerProvider computer={computer}>
          <DubbingStudio
            workspaces={withSamples(workspaces, generations)}
            start={pickStart(workspaces, generations)}
            transcribers={transcribers}
            translators={translators}
          />
        </LinkedComputerProvider>
      )}
      <HistoryList generations={generations.filter(({ kind }) => kind === "dub")} emptyText="Dubbed videos and audio are saved here." />
    </>
  );
}

export default function DubbingPage() {
  return (
    <>
      <PageHeader title="Dubbing" description="Give a video or recording a new voice, in the same or another language. You check the lines before anything is spoken." />
      <Suspense fallback={<PageSkeleton />}>
        <Dubbing />
      </Suspense>
    </>
  );
}
