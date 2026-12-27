import { io } from "next/cache";
import { Suspense } from "react";
import { AuthCard } from "@/components/modules/Auth/AuthCard";
import { SignInLink } from "@/components/modules/Auth/AuthLinks";
import { InviteForm } from "@/components/modules/Auth/InviteForm";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { pageTitle } from "@/lib/i18n/server";
import { findInvitedName } from "@/services/users.services";

// The address is a secret until it is used, so no other site and no search engine may see it.
export const generateMetadata = pageTitle("Choose a password", { referrer: "no-referrer", robots: { index: false } });

async function Invite({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  // The check reads the current time, which Next must not do ahead of the request.
  await io();
  const name = await findInvitedName(token);
  if (!name) {
    return (
      <AuthCard title="This link does not work" description="It was used already, or it is more than 7 days old. Ask for a new link.">
        <SignInLink />
      </AuthCard>
    );
  }

  return (
    <AuthCard title={{ key: "Welcome, {name}", values: { name } }} description="Choose a password. Next time you sign in with this name and password.">
      <InviteForm token={token} name={name} />
    </AuthCard>
  );
}

export default function InvitePage(props: PageProps<"/invite/[token]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Invite {...props} />
    </Suspense>
  );
}
