import { Suspense } from "react";
import { TranscribeForm } from "@/components/modules/Transcribe/TranscribeForm";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { listConnectionsFor } from "@/services/connections.services";

export const generateMetadata = pageTitle("Speech to text");

async function Transcribe() {
  const user = await requireUser();
  const apis = await listConnectionsFor(user, "transcribe");
  if (apis.length === 0) return <NoApiYet reason="Add an API first. Fish Audio, Google Gemini and Cartesia all understand Bangla." hasLocalModels />;
  return <TranscribeForm apis={apis} />;
}

export default function TranscribePage() {
  return (
    <>
      <PageHeader title="Speech to text" description="Turn a recording into text you can edit and copy." />
      <Suspense fallback={<PageSkeleton />}>
        <Transcribe />
      </Suspense>
    </>
  );
}
