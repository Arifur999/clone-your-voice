import { Suspense } from "react";
import { CloneForm } from "@/components/modules/Voices/CloneForm";
import { SavedVoices } from "@/components/modules/Voices/SavedVoices";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { canDo, PROVIDERS } from "@/lib/providers/catalog";
import { pickStart } from "@/lib/tts/pickStart";
import { withSamples } from "@/lib/tts/withSamples";
import { listWorkspaces } from "@/services/connections.services";
import { listGenerations } from "@/services/generations.services";

export const generateMetadata = pageTitle("Clone voice");

async function Voices() {
  const user = await requireUser();
  const [workspaces, generations] = await Promise.all([listWorkspaces(user), listGenerations(user)]);
  const cloning = workspaces.filter(({ connection }) => canDo(connection, "clone"));
  if (cloning.length === 0) return <NoApiYet reason="Add an API that can clone voices, such as Fish Audio." hasLocalModels />;

  // The form does not open with an API that may refuse to clone while there is another.
  const willClone = cloning.filter(({ connection: { provider } }) => PROVIDERS[provider].isOnThisComputer || !PROVIDERS[provider].cloneNote);

  return (
    <>
      <CloneForm workspaces={cloning} start={pickStart(willClone.length > 0 ? willClone : cloning, generations)} />
      <SavedVoices workspaces={withSamples(cloning, generations)} />
    </>
  );
}

export default function VoicesPage() {
  return (
    <>
      <PageHeader title="Clone voice" description="Give a voice sample and a text, choose a model, and hear the text in that voice. Then save the voice for later." />
      <Suspense fallback={<PageSkeleton />}>
        <Voices />
      </Suspense>
    </>
  );
}
