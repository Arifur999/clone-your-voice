import { Suspense } from "react";
import { EditStudio } from "@/components/modules/Edit/EditStudio";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { pageTitle } from "@/lib/i18n/server";

export const generateMetadata = pageTitle("Change audio");

export default function EditPage({ params }: PageProps<"/edit/[id]">) {
  return (
    <>
      <PageHeader title="Change audio" description="Correct a text or let a part be spoken again. Only that part is made, and the old audio stays." />
      <Suspense fallback={<PageSkeleton />}>
        <EditStudio params={params} />
      </Suspense>
    </>
  );
}
