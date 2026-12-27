import { Suspense } from "react";
import { SpeechStudio } from "@/components/modules/Speech/SpeechStudio";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { pageTitle } from "@/lib/i18n/server";

export const generateMetadata = pageTitle("Text to speech");

// The Use button of a saved voice opens /?api=<connection>&voice=<voice>.
export default function SpeechPage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <PageHeader title="Text to speech" description="Write text and hear it in any of your voices." />
      <Suspense fallback={<PageSkeleton />}>
        <SpeechStudio kind="speech" searchParams={searchParams} />
      </Suspense>
    </>
  );
}
