"use client";

import { useT } from "@/components/shared/Language";
import type { Computer } from "@/lib/local/computer";
import type { Studio } from "@/lib/local/studio";
import { ComputerFacts } from "./ComputerFacts";
import { StudioSetup } from "./StudioSetup";

interface ThisComputerProps {
  computer: Computer;
  studio: Studio;
}

// For the app on the user's own computer: everything can be set up from here.
export function ThisComputer({ computer, studio }: ThisComputerProps) {
  const t = useT();

  return (
    <div className="space-y-8">
      <section aria-labelledby="computer-title" className="space-y-4 rounded-lg border p-5">
        <h2 id="computer-title" className="text-lg font-semibold">
          {t("Your computer")}
        </h2>
        <ComputerFacts computer={computer} />
      </section>
      <StudioSetup computer={computer} studio={studio} />
    </div>
  );
}
