"use client";

import { Check, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useT } from "@/components/shared/Language";
import { isOptional, SETUP_STEPS, type SetupStep } from "@/lib/local/setup";
import { cn } from "@/lib/utils";

// All steps with what is done, each a link to its own page.
export function StepList({ steps }: { steps: SetupStep[] }) {
  const t = useT();

  return (
    <ol className="divide-y rounded-lg border">
      {steps.map(({ id, isDone }, index) => (
        <li key={id}>
          <Link href={SETUP_STEPS[id].href} className="flex items-center gap-4 px-4 py-4 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50">
            <span
              aria-hidden="true"
              className={cn("flex size-7 shrink-0 items-center justify-center rounded-full border text-sm tabular-nums", isDone && "border-primary bg-primary text-primary-foreground")}
            >
              {isDone ? <Check className="size-4" /> : index + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{t(SETUP_STEPS[id].title)}</span>
              <span className="block text-sm text-muted-foreground">{isDone ? t("Done") : isOptional(id) ? t("If you like") : t("Still to do")}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ol>
  );
}
