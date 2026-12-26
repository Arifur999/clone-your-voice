import type { Metadata } from "next";
import { Suspense } from "react";
import { SpeechStudio } from "@/components/modules/Speech/SpeechStudio";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

export const metadata: Metadata = { title: "Dialogue" };

export default function DialoguePage() {
  return (
    <>
      <PageHeader title="Dialogue" description="Give each line its own voice and get one audio file." />
      <Suspense fallback={<PageSkeleton />}>
        <SpeechStudio kind="dialogue" />
      </Suspense>
    </>
  );
}
