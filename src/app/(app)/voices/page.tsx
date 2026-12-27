import { Suspense } from "react";
import { CloneForm } from "@/components/modules/Voices/CloneForm";
import { SavedVoices } from "@/components/modules/Voices/SavedVoices";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { localModel } from "@/lib/local/models";
import { canDo, PROVIDERS } from "@/lib/providers/catalog";
import { pickStart } from "@/lib/tts/pickStart";
import { findLastAudio, withSamples } from "@/lib/tts/withSamples";
import { listSpeakers } from "@/services/computerStudio.services";
import { listGenerations } from "@/services/generations.services";
import type { Workspace } from "@/types/tts.types";

export const generateMetadata = pageTitle("Clone voice");

// Some free models only speak with voices of their own.
const withCloningModels = (workspace: Workspace): Workspace => ({ ...workspace, models: workspace.models.filter(({ id }) => localModel(id)?.clones !== false) });

async function Voices() {
  const user = await requireUser();
  const [workspaces, generations] = await Promise.all([listSpeakers(user), listGenerations(user)]);
  const cloning = workspaces.filter(({ connection }) => canDo(connection, "clone")).map(withCloningModels);
  if (cloning.length === 0) return <NoApiYet reason="Add an API that can clone voices, such as Fish Audio." hasLocalModels />;

  // The form does not open with an API that may refuse to clone while there is another.
  const willClone = cloning.filter(({ connection: { provider } }) => PROVIDERS[provider].isOnThisComputer || !PROVIDERS[provider].cloneNote);

  const computerVoices = cloning.flatMap(({ computer, voices }) => (computer ? voices.filter(({ isMine }) => isMine) : []));

  return (
    <>
      <CloneForm
        workspaces={cloning}
        start={pickStart(willClone.length > 0 ? willClone : cloning, generations)}
        lastAudio={Object.fromEntries(computerVoices.map(({ id }) => [id, findLastAudio(generations, id)]))}
      />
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
