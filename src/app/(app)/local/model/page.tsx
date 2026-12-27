import { ModelStep } from "@/components/modules/Local/ModelStep";
import { NoFactsYet } from "@/components/modules/Local/NoFactsYet";
import { OtherComputer } from "@/components/modules/Local/OtherComputer";
import { SetupPage } from "@/components/modules/Local/SetupPage";
import { pageTitle } from "@/lib/i18n/server";
import { readLinkedStudio, REFRESH_MS, type Setup } from "@/services/setup.services";
import type { User } from "@/types/user.types";

export const generateMetadata = pageTitle("Choose a voice model");

async function Models({ setup, user }: { setup: Setup; user: User }) {
  if (setup.kind === "none") return <OtherComputer />;
  if (setup.kind === "own") return <ModelStep computer={setup.computer} studio={setup.studio} refreshMs={REFRESH_MS.own} />;
  const { computer } = setup;
  if (!computer.facts) return <NoFactsYet />;
  return <ModelStep computer={computer.facts} studio={await readLinkedStudio(user, computer)} refreshMs={REFRESH_MS.linked} isLinked linkedName={computer.studio === "missing" ? undefined : computer.name} />;
}

export default function ModelPage() {
  return <SetupPage step="model">{(setup, user) => <Models setup={setup} user={user} />}</SetupPage>;
}
