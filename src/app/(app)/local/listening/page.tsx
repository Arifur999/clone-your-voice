import { LinkFirst } from "@/components/modules/Local/LinkFirst";
import { ListeningStep } from "@/components/modules/Local/ListeningStep";
import { NoFactsYet } from "@/components/modules/Local/NoFactsYet";
import { SetupPage } from "@/components/modules/Local/SetupPage";
import { pageTitle } from "@/lib/i18n/server";
import { readLinkedStudio, REFRESH_MS, type Setup } from "@/services/setup.services";
import type { User } from "@/types/user.types";

export const generateMetadata = pageTitle("Get ready to clone");

async function Listening({ setup, user }: { setup: Setup; user: User }) {
  if (setup.kind === "none") return <LinkFirst />;
  if (setup.kind === "own") return <ListeningStep computer={setup.computer} studio={setup.studio} refreshMs={REFRESH_MS.own} />;
  const { computer, steps } = setup;
  const isNews = !steps.some(({ id, isDone }) => id === "listening" && isDone);
  if (!computer.facts) return <NoFactsYet />;
  return <ListeningStep computer={computer.facts} studio={await readLinkedStudio(user, computer)} refreshMs={REFRESH_MS.linked} isNews={isNews} />;
}

export default function ListeningPage() {
  return <SetupPage step="listening">{(setup, user) => <Listening setup={setup} user={user} />}</SetupPage>;
}
