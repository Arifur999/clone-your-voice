import { Suspense } from "react";
import { SoundForm } from "@/components/modules/SoundEffects/SoundForm";
import { HistoryList } from "@/components/shared/HistoryList";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { listApiOptions } from "@/services/connections.services";
import { listGenerations } from "@/services/generations.services";

export const generateMetadata = pageTitle("Sound effects");

async function SoundEffects() {
  const user = await requireUser();
  const [apis, generations] = await Promise.all([listApiOptions(user, "soundEffects"), listGenerations(user)]);
  const sounds = generations.filter(({ kind }) => kind === "sound");

  return (
    <>
      {apis.length === 0 ? (
        <NoApiYet reason="Sound effects need a fal.ai key. It is paid per use, about $0.01 for each sound." />
      ) : (
        <SoundForm apis={apis} start={sounds[0]} />
      )}
      <HistoryList generations={sounds} emptyText="Sounds you make are saved here, ready to play or download." />
    </>
  );
}

export default function SoundEffectsPage() {
  return (
    <>
      <PageHeader title="Sound effects" description="Describe a sound and get it as an audio file." />
      <Suspense fallback={<PageSkeleton />}>
        <SoundEffects />
      </Suspense>
    </>
  );
}
