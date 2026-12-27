import { Done } from "@/components/modules/Local/Done";
import { HelperUpdate } from "@/components/modules/Local/HelperUpdate";
import { InstallStudio } from "@/components/modules/Local/InstallStudio";
import { FirstClick, InstallThere } from "@/components/modules/Local/InstallThere";
import { LinkFirst } from "@/components/modules/Local/LinkFirst";
import { SetupPage } from "@/components/modules/Local/SetupPage";
import { T } from "@/components/shared/Language";
import { pageTitle } from "@/lib/i18n/server";
import type { Setup } from "@/services/setup.services";

export const generateMetadata = pageTitle("Get VoiceStudio");

function StudioStep({ setup }: { setup: Setup }) {
  if (setup.kind === "none") return <LinkFirst />;
  if (setup.kind === "own") {
    return setup.studio.isRunning ? <Done title={<T text="VoiceStudio is running" />} /> : <InstallStudio computer={setup.computer} hint={setup.studio.reason} />;
  }
  const { studio, name, hasOldHelper } = setup.computer;
  if (studio === "missing") return hasOldHelper ? <HelperUpdate /> : <InstallThere computer={setup.computer} />;
  if (studio === "setup") return <FirstClick name={name} />;
  // Whether it is on is said above, next to the button for it.
  return studio && studio !== "broken" && <Done title={<T text="VoiceStudio is installed" />} />;
}

export default function StudioPage() {
  return <SetupPage step="studio">{(setup) => <StudioStep setup={setup} />}</SetupPage>;
}
