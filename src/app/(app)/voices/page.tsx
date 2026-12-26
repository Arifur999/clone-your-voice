import { Suspense } from "react";
import { CloneForm } from "@/components/modules/Voices/CloneForm";
import { MyVoices } from "@/components/modules/Voices/MyVoices";
import { HistoryList } from "@/components/shared/HistoryList";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { canDo } from "@/lib/providers/catalog";
import { pickStart } from "@/lib/tts/pickStart";
import { listWorkspaces } from "@/services/connections.services";
import { listGenerations } from "@/services/generations.services";

export const generateMetadata = pageTitle("Clone voice");

async function Voices() {
  const user = await requireUser();
  const [workspaces, generations] = await Promise.all([listWorkspaces(user), listGenerations(user)]);
  const cloning = workspaces.filter(({ connection }) => canDo(connection, "clone"));
  if (cloning.length === 0) return <NoApiYet reason="Add an API that can clone voices, such as Fish Audio." />;

  return (
    <>
      <CloneForm workspaces={cloning} start={pickStart(cloning, generations)} />
      <HistoryList
        generations={generations.filter(({ kind }) => kind === "speech")}
        emptyText="Audio you generate is saved here, ready to play or download."
      />
      <MyVoices workspaces={cloning} />
    </>
  );
}

export default function VoicesPage() {
  return (
    <>
      <PageHeader title="Clone voice" description="Give a sample of your voice and a text, and hear the text in your voice." />
      <Suspense fallback={<PageSkeleton />}>
        <Voices />
      </Suspense>
    </>
  );
}
