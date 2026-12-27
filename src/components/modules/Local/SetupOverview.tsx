"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import type { AppText } from "@/lib/i18n/text";
import { findNextStep, SETUP_STEPS, type SetupStep } from "@/lib/local/setup";
import { LEARNING_VIDEO } from "@/lib/welcome";
import { Done } from "./Done";
import { StepList } from "./StepList";

const REASONS: AppText[] = ["Free, without a key and without a limit", "Your cloned voice stays on your computer", "You do everything from this website, also from your phone"];

function Welcome({ next }: { next: SetupStep }) {
  const t = useT();
  return (
    <section aria-labelledby="welcome-title" className="space-y-4 rounded-lg border border-primary p-5">
      <h2 id="welcome-title" className="text-lg font-semibold">
        {t("Your own computer makes the voice")}
      </h2>
      <ul className="space-y-2">
        {REASONS.map((reason) => (
          <li key={t(reason)} className="flex items-start gap-2">
            <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
            {t(reason)}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href={SETUP_STEPS[next.id].href}>{t("Start")}</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href={LEARNING_VIDEO}>{t("Watch how it is done")}</Link>
        </Button>
      </div>
    </section>
  );
}

// The start of the setup, and later the place to change it.
export function SetupOverview({ steps }: { steps: SetupStep[] }) {
  const t = useT();
  const next = findNextStep(steps);
  const isNew = steps.every(({ isDone }) => !isDone);

  return (
    <div className="space-y-6">
      {!next && (
        <Done title={t("Everything is ready. What do you want to make?")}>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="lg">
              <Link href="/voices">{t("Clone voice")}</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/">{t("Voice panel")}</Link>
            </Button>
          </div>
        </Done>
      )}
      {next && isNew && <Welcome next={next} />}
      <section aria-labelledby="steps-title" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="steps-title" className="text-lg font-semibold">
            {t("Setup")}
          </h2>
          {next && !isNew && (
            <Button asChild>
              <Link href={SETUP_STEPS[next.id].href}>{t("Continue")}</Link>
            </Button>
          )}
        </div>
        <StepList steps={steps} />
      </section>
    </div>
  );
}
