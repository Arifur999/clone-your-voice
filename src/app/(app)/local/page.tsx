import { Suspense } from "react";
import { ComputerCard } from "@/components/modules/Local/ComputerCard";
import { ComputerFacts } from "@/components/modules/Local/ComputerFacts";
import { HelperUpdate } from "@/components/modules/Local/HelperUpdate";
import { SetupOverview } from "@/components/modules/Local/SetupOverview";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { readSetup } from "@/services/setup.services";

export const generateMetadata = pageTitle("On your computer");

async function Overview() {
  const setup = await readSetup(await requireUser());
  return (
    <div className="space-y-6">
      {setup.kind === "linked" && setup.computer.hasOldHelper && <HelperUpdate />}
      {setup.kind === "linked" && <ComputerCard computer={setup.computer} hasDetails />}
      {setup.kind === "own" && (
        <div className="rounded-lg border p-5">
          <ComputerFacts computer={setup.computer} />
        </div>
      )}
      <SetupOverview steps={setup.steps} />
    </div>
  );
}

export default function LocalPage() {
  return (
    <>
      <PageHeader title="On your computer" description="Free voice models that run on your own computer. No key, no limit, and your cloned voice is kept there." />
      <Suspense fallback={<PageSkeleton />}>
        <Overview />
      </Suspense>
    </>
  );
}
