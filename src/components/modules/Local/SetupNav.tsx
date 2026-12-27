"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { SETUP_STEPS, type SetupStep, type SetupStepId } from "@/lib/local/setup";
import { cn } from "@/lib/utils";

interface SetupNavProps {
  steps: SetupStep[];
  current: SetupStepId;
}

// Where somebody is in the setup. Every step can be opened at any time.
export function SetupNav({ steps, current }: SetupNavProps) {
  const t = useT();
  const position = steps.findIndex(({ id }) => id === current) + 1;

  return (
    <nav aria-label={t("Setup steps")} className="space-y-2">
      <p className="text-sm text-muted-foreground tabular-nums sm:sr-only">{t("Step {number} of {total}", { number: position, total: steps.length })}</p>
      <ol className="flex gap-1.5 sm:gap-3">
        {steps.map(({ id, isDone }, index) => {
          const isCurrent = id === current;
          return (
            <li key={id} className="min-w-0 flex-1">
              <Link
                href={SETUP_STEPS[id].href}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "block space-y-2 rounded-lg py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  isCurrent ? "font-medium" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span aria-hidden="true" className={cn("block h-1.5 rounded-full", isCurrent ? "bg-primary" : isDone ? "bg-primary/40" : "bg-muted")} />
                <span className="sr-only sm:not-sr-only sm:flex sm:items-center sm:gap-1.5">
                  {isDone ? <Check className="size-4 shrink-0 text-primary" aria-hidden="true" /> : <span className="tabular-nums">{`${index + 1}.`}</span>}
                  <span className="truncate">{t(SETUP_STEPS[id].label)}</span>
                  {isDone && <span className="sr-only">{t("Done")}</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// To the step before and the one after. The last one leads back to the start.
export function SetupButtons({ steps, current }: SetupNavProps) {
  const t = useT();
  const index = steps.findIndex(({ id }) => id === current);
  const before = steps[index - 1];
  const after = steps[index + 1];
  const isDone = steps[index]?.isDone;

  return (
    <div className="flex flex-wrap justify-between gap-3 border-t pt-5">
      <Button asChild variant="outline" size="lg">
        <Link href={before ? SETUP_STEPS[before.id].href : "/local"}>
          <ArrowLeft aria-hidden="true" />
          {t("Back")}
        </Link>
      </Button>
      <Button asChild variant={isDone ? "default" : "outline"} size="lg">
        <Link href={after ? SETUP_STEPS[after.id].href : "/local"}>
          {after ? t("Next: {step}", { step: { text: SETUP_STEPS[after.id].label } }) : t("Finish")}
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}
