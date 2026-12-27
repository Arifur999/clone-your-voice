import { Suspense } from "react";
import { VoicePanel } from "@/components/modules/Panel/VoicePanel";
import { SavedVoices } from "@/components/modules/Voices/SavedVoices";
import { LinkedComputerProvider } from "@/components/shared/LinkedComputer";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { listCloning } from "@/lib/tts/listCloning";
import { pickStart } from "@/lib/tts/pickStart";
import { findLastAudios, withSamples } from "@/lib/tts/withSamples";
import { listSpeakers, readComputerView } from "@/services/computerStudio.services";
import { listGenerations } from "@/services/generations.services";
import { listSamples } from "@/services/samples.services";

export const generateMetadata = pageTitle("Clone voice");

async function Voices() {
  const user = await requireUser();
  const [workspaces, generations, samples, computer] = await Promise.all([listSpeakers(user), listGenerations(user), listSamples(user), readComputerView(user)]);
  const cloning = listCloning(workspaces);
  if (cloning.length === 0) return <NoApiYet reason="Add an API that can clone voices, such as Fish Audio." hasLocalModels />;

  return (
    <>
      <LinkedComputerProvider computer={computer}>
        {/* What cloned last is the last API that was used, unless that one may refuse. */}
        <VoicePanel workspaces={cloning} start={pickStart(cloning, generations)} samples={samples} lastAudio={findLastAudios(generations)} />
      </LinkedComputerProvider>
      <SavedVoices workspaces={withSamples(cloning, generations)} />
    </>
  );
}

export default function VoicesPage() {
  return (
    <>
      <PageHeader title="Clone voice" description="Give your voice once. After that you only write a text, and hear it in that voice with any model." />
      <Suspense fallback={<PageSkeleton />}>
        <Voices />
      </Suspense>
    </>
  );
}
