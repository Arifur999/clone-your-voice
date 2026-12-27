import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AgreeForm } from "@/components/modules/Auth/AgreeForm";
import { AuthCard } from "@/components/modules/Auth/AuthCard";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";

export const generateMetadata = pageTitle("Terms and privacy");

async function Agree() {
  const { mustAgree } = await requireUser();
  if (!mustAgree) redirect("/");
  return (
    <AuthCard title="Before you go on" description="The app has rules about cloning voices, and says what it saves. Read them once. Everything you made is still there.">
      <AgreeForm />
    </AuthCard>
  );
}

export default function AgreePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Agree />
    </Suspense>
  );
}
