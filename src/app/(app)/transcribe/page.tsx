import { Suspense } from "react";
import { ComputerTexts } from "@/components/modules/Transcribe/ComputerTexts";
import { TranscribeForm } from "@/components/modules/Transcribe/TranscribeForm";
import { LinkedComputerProvider } from "@/components/shared/LinkedComputer";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { listHeardTexts } from "@/services/computerReadings.services";
import { listWorkers, readComputerView } from "@/services/computerStudio.services";

export const generateMetadata = pageTitle("Speech to text");

async function Transcribe() {
  const user = await requireUser();
  const [apis, computer, texts] = await Promise.all([listWorkers(user, "transcribe"), readComputerView(user), listHeardTexts(user)]);
  return (
    <div className="space-y-10">
      {apis.length === 0 ? (
        <NoApiYet reason="Add an API first. Fish Audio, Google Gemini and Cartesia all understand Bangla." hasLocalModels />
      ) : (
        <LinkedComputerProvider computer={computer}>
          <TranscribeForm apis={apis} />
        </LinkedComputerProvider>
      )}
      <ComputerTexts texts={texts} />
    </div>
  );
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
