"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { Computer } from "@/lib/local/computer";
import { rateModels, recommendListeningModel, recommendModel } from "@/lib/local/fit";
import { isDownloading, type Studio } from "@/lib/local/studio";
import { ModelLists } from "./ModelLists";
import { Recommendation } from "./Recommendation";
import { SetupSteps } from "./SetupSteps";

interface StudioSetupProps {
  computer: Computer;
  studio: Studio;
  // True for the computer that a user linked, which takes longer to ask and cannot clone yet.
  isLinked?: boolean;
}

// The model that fits the computer, the steps to get it, and all the others.
export function StudioSetup({ computer, studio, isLinked = false }: StudioSetupProps) {
  const router = useRouter();
  const isBusy = isDownloading(studio);
  const refreshMs = isLinked ? 10_000 : 4_000;

  useEffect(() => {
    if (!isBusy) return;
    const timer = setInterval(() => router.refresh(), refreshMs);
    return () => clearInterval(timer);
  }, [isBusy, refreshMs, router]);

  const rated = rateModels(computer);
  const recommended = recommendModel(rated);

  return (
    <>
      <Recommendation recommended={recommended}>
        {recommended && (
          <SetupSteps computer={computer} studio={studio} model={recommended.model} listening={isLinked ? null : recommendListeningModel(computer)} />
        )}
      </Recommendation>
      <ModelLists rated={rated} studio={studio} />
    </>
  );
}
