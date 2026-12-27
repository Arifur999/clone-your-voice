import { Suspense, type ReactNode } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { SETUP_STEPS, type SetupStepId } from "@/lib/local/setup";
import { readSetup, type Setup } from "@/services/setup.services";
import type { User } from "@/types/user.types";
import { ComputerCard } from "./ComputerCard";
import { SetupButtons, SetupNav } from "./SetupNav";

interface SetupPageProps {
  step: SetupStepId;
  // What there is to do. May take a while, because the computer may have to be asked.
  children: (setup: Setup, user: User) => ReactNode;
}

async function StepContent({ step, children }: SetupPageProps) {
  const user = await requireUser();
  const setup = await readSetup(user);

  return (
    <div className="space-y-6">
      <SetupNav steps={setup.steps} current={step} />
      {setup.kind === "linked" && <ComputerCard computer={setup.computer} hasDetails={step === "link"} />}
      <Suspense fallback={<PageSkeleton />}>{children(setup, user)}</Suspense>
      <SetupButtons steps={setup.steps} current={step} />
    </div>
  );
}

// One step of setting up a computer.
export function SetupPage(props: SetupPageProps) {
  const { title, description } = SETUP_STEPS[props.step];
  return (
    <>
      <PageHeader title={title} description={description} />
      <Suspense fallback={<PageSkeleton />}>
        <StepContent {...props} />
      </Suspense>
    </>
  );
}
