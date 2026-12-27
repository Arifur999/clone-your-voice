import { Suspense } from "react";
import { OtherComputer } from "@/components/modules/Local/OtherComputer";
import { ThisComputer } from "@/components/modules/Local/ThisComputer";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { IS_CLOUD } from "@/lib/limits";
import { readComputer } from "@/services/computer.services";
import { canUseStudio, readStudio } from "@/services/localStudio.services";

export const generateMetadata = pageTitle("On your computer");

async function LocalModels() {
  const user = await requireUser();
  if (!canUseStudio(user)) {
    return (
      <OtherComputer
        reason={
          IS_CLOUD
            ? "This website cannot reach your computer. The models work when the app runs on the same computer as VoiceStudio."
            : "Only the owner of this app can use the models of the computer it runs on. On your own computer, run the app yourself."
        }
      />
    );
  }

  const [computer, studio] = await Promise.all([readComputer(), readStudio(user)]);
  return <ThisComputer computer={computer} studio={studio} />;
}

export default function LocalPage() {
  return (
    <>
      <PageHeader title="On your computer" description="Free voice models that run on your own computer. No key, no limit, and your voice stays with you." />
      <Suspense fallback={<PageSkeleton />}>
        <LocalModels />
      </Suspense>
    </>
  );
}
