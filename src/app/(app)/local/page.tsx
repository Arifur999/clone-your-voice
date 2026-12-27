import { Suspense } from "react";
import { LinkedComputer } from "@/components/modules/Local/LinkedComputer";
import { OtherComputer } from "@/components/modules/Local/OtherComputer";
import { StudioSetup } from "@/components/modules/Local/StudioSetup";
import { ThisComputer } from "@/components/modules/Local/ThisComputer";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { IS_CLOUD } from "@/lib/limits";
import type { Studio } from "@/lib/local/studio";
import { readComputer } from "@/services/computer.services";
import { readComputerView } from "@/services/computerStudio.services";
import { canUseStudio, readStudio } from "@/services/localStudio.services";
import type { ComputerView } from "@/types/computer.types";
import type { User } from "@/types/user.types";

export const generateMetadata = pageTitle("On your computer");

const readLinkedStudio = async (user: User, { isOnline, studio }: ComputerView): Promise<Studio> => {
  if (isOnline && studio === "on") {
    const answer = await readStudio(user);
    // It may just have been turned off. That does not mean it has to be installed again.
    return answer.isRunning ? answer : { ...answer, isInstalled: true };
  }
  const isInstalled = studio !== "missing";
  return { isRunning: false, isInstalled, reason: isInstalled ? "Turn it on above. Then you can download models here." : "Install it on that computer. This page notices it by itself." };
};

async function LinkedStudio({ user, computer }: { user: User; computer: ComputerView }) {
  return computer.facts && <StudioSetup computer={computer.facts} studio={await readLinkedStudio(user, computer)} isLinked />;
}

async function LocalModels() {
  const user = await requireUser();
  if (canUseStudio(user)) {
    const [computer, studio] = await Promise.all([readComputer(), readStudio(user)]);
    return <ThisComputer computer={computer} studio={studio} />;
  }

  const linked = await readComputerView(user);
  if (linked) {
    return (
      <LinkedComputer computer={linked}>
        <Suspense fallback={<PageSkeleton />}>
          <LinkedStudio user={user} computer={linked} />
        </Suspense>
      </LinkedComputer>
    );
  }
  return (
    <OtherComputer
      reason={
        IS_CLOUD
          ? "The small app that links a computer only exists for Windows so far. On this one, the models work when the app itself runs next to VoiceStudio."
          : "Only the owner of this app can use the models of the computer it runs on. On your own computer, run the app yourself."
      }
    />
  );
}

export default function LocalPage() {
  return (
    <>
      <PageHeader title="On your computer" description="Free voice models that run on your own computer. No key, no limit, and your cloned voice is kept there." />
      <Suspense fallback={<PageSkeleton />}>
        <LocalModels />
      </Suspense>
    </>
  );
}
