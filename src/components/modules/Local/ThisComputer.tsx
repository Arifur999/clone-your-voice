"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useT } from "@/components/shared/Language";
import type { Computer } from "@/lib/local/computer";
import { rateModels, recommendListeningModel, recommendModel } from "@/lib/local/fit";
import { isDownloading, type Studio } from "@/lib/local/studio";
import { ComputerFacts } from "./ComputerFacts";
import { ModelLists } from "./ModelLists";
import { Recommendation } from "./Recommendation";
import { SetupSteps } from "./SetupSteps";

const REFRESH_MS = 4_000;

interface ThisComputerProps {
  computer: Computer;
  studio: Studio;
}

// For the app on the user's own computer: everything can be set up from here.
export function ThisComputer({ computer, studio }: ThisComputerProps) {
  const t = useT();
  const router = useRouter();
  const isBusy = isDownloading(studio);

  useEffect(() => {
    if (!isBusy) return;
    const timer = setInterval(() => router.refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [isBusy, router]);

  const rated = rateModels(computer);
  const recommended = recommendModel(rated);

  return (
    <div className="space-y-8">
      <section aria-labelledby="computer-title" className="space-y-4 rounded-lg border p-5">
        <h2 id="computer-title" className="text-lg font-semibold">
          {t("Your computer")}
        </h2>
        <ComputerFacts computer={computer} />
      </section>
      <Recommendation recommended={recommended}>
        {recommended && <SetupSteps computer={computer} studio={studio} model={recommended.model} listening={recommendListeningModel(computer)} />}
      </Recommendation>
      <ModelLists rated={rated} studio={studio} />
    </div>
  );
}
