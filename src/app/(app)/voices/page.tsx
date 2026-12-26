import type { Metadata } from "next";
import { Suspense } from "react";
import { CloneForm } from "@/components/modules/Voices/CloneForm";
import { MyVoices } from "@/components/modules/Voices/MyVoices";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { canDo } from "@/lib/providers/catalog";
import { listWorkspaces } from "@/services/connections.services";

export const metadata: Metadata = { title: "Clone voice" };

async function Voices() {
  const user = await requireUser();
  const cloning = (await listWorkspaces(user)).filter(({ connection }) => canDo(connection, "clone"));
  if (cloning.length === 0) return <NoApiYet reason="Add an API that can clone voices, such as Fish Audio." />;

  return (
    <>
      <CloneForm apis={cloning.map(({ connection }) => connection)} />
      <MyVoices workspaces={cloning} />
    </>
  );
}

export default function VoicesPage() {
  return (
    <>
      <PageHeader title="Clone voice" description="Make a copy of your voice from a short recording." />
      <Suspense fallback={<PageSkeleton />}>
        <Voices />
      </Suspense>
    </>
  );
}
