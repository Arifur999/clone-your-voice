"use client";

import type { ReactNode } from "react";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import type { RatedModel } from "@/lib/local/fit";
import { ModelFacts } from "./ModelFacts";

// `children` is how to get it.
export function Recommendation({ recommended, isDownloaded, children }: { recommended: RatedModel | null; isDownloaded?: boolean; children: ReactNode }) {
  const t = useT();
  if (!recommended) return <Message>{t("None of these models can run here. They need a computer with at least 4 GB of memory.")}</Message>;

  return (
    <section aria-labelledby="recommended-title" className="space-y-5 rounded-lg border border-primary p-5">
      <div className="space-y-3">
        <div className="space-y-1">
          <h2 id="recommended-title" className="text-lg font-semibold">
            {t("Recommended for this computer")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t(
              recommended.model.clones && recommended.model.speaks.includes("bn")
                ? "Of all the models this computer can run, it sounds best in Bangla and can copy your voice."
                : "The best one that this computer can run.",
            )}
          </p>
        </div>
        <ModelFacts rated={recommended} isDownloaded={isDownloaded} />
        {recommended.fit === "slow" && (
          <p className="text-sm text-muted-foreground">{t("It works without a strong graphics card, but a sentence may take a minute or more.")}</p>
        )}
      </div>
      {children}
    </section>
  );
}
