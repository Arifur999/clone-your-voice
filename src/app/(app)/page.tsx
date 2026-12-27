import { Suspense } from "react";
import { PanelStudio } from "@/components/modules/Panel/PanelStudio";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { pageTitle } from "@/lib/i18n/server";

export const generateMetadata = pageTitle("Voice panel");

export default function PanelPage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <PageHeader title="Voice panel" description="Choose a voice or give your own, write a text, and hear it. You can change it afterwards." />
      <Suspense fallback={<PageSkeleton />}>
        <PanelStudio searchParams={searchParams} />
      </Suspense>
    </>
  );
}
