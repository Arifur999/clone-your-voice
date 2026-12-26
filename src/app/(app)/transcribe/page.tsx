import type { Metadata } from "next";
import { Suspense } from "react";
import { TranscribeForm } from "@/components/modules/Transcribe/TranscribeForm";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { listConnectionsFor } from "@/services/connections.services";

export const metadata: Metadata = { title: "Speech to text" };

async function Transcribe() {
  const user = await requireUser();
  const apis = await listConnectionsFor(user, "transcribe");
  return apis.length === 0 ? <NoApiYet reason="Add an API first. Fish Audio, Google Gemini and Cartesia all understand Bangla." /> : <TranscribeForm apis={apis} />;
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
