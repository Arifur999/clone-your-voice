import { Suspense } from "react";
import { ConnectionCard } from "@/components/modules/Settings/ConnectionCard";
import { ConnectionForm } from "@/components/modules/Settings/ConnectionForm";
import { T } from "@/components/shared/Language";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { IS_CLOUD } from "@/lib/limits";
import { listPublicConnections, mayUseLocalApis } from "@/services/connections.services";

export const generateMetadata = pageTitle("API settings");

async function Connections() {
  const user = await requireUser();
  const connections = await listPublicConnections(user);
  const mayUseLocal = !IS_CLOUD && mayUseLocalApis(user);

  return (
    <div className="space-y-8">
      {connections.length > 0 && (
        <ul className="space-y-3">
          {connections.map((connection) => (
            <ConnectionCard key={connection.id} connection={connection} mayUseLocal={mayUseLocal} />
          ))}
        </ul>
      )}
      <section aria-labelledby="add-title" className="space-y-4">
        <h2 id="add-title" className="text-lg font-semibold">
          <T text="Add an API" />
        </h2>
        <ConnectionForm mayUseLocal={mayUseLocal} />
      </section>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="API settings" description="Add the voice APIs you want to use, change their keys, or switch models." />
      <Suspense fallback={<PageSkeleton />}>
        <Connections />
      </Suspense>
    </>
  );
}
