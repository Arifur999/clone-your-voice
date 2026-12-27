import { io } from "next/cache";
import { Suspense } from "react";
import { AddUserForm } from "@/components/modules/Users/AddUserForm";
import { SignUpSwitch } from "@/components/modules/Users/SignUpSwitch";
import { UserList } from "@/components/modules/Users/UserList";
import { T } from "@/components/shared/Language";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireOwner } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { IS_CLOUD } from "@/lib/limits";
import { countComputers, MAX_COMPUTERS } from "@/services/linkedComputer.services";
import { getSettings } from "@/services/settings.services";
import { listUsers, MAX_USERS } from "@/services/users.services";

export const generateMetadata = pageTitle("Users");

async function Users() {
  await requireOwner();
  // Whether an invite is too old depends on the current time.
  await io();
  const [users, { isSignUpOpen }, computers] = await Promise.all([listUsers(), getSettings(), countComputers()]);

  return (
    <div className="space-y-8">
      <SignUpSwitch isOpen={isSignUpOpen} />
      <section aria-labelledby="users-title" className="space-y-4">
        <div>
          <h2 id="users-title" className="text-lg font-semibold">
            <T text={{ key: "{count} of {maximum} accounts", values: { count: users.length, maximum: MAX_USERS } }} />
          </h2>
          {IS_CLOUD && (
            <p className="text-sm text-muted-foreground">
              <T text={{ key: "{count} of {maximum} places for connected computers are taken.", values: { count: computers, maximum: MAX_COMPUTERS } }} />
            </p>
          )}
        </div>
        {users.length > 0 && <UserList users={users} />}
      </section>
      <section aria-labelledby="add-title" className="space-y-4">
        <h2 id="add-title" className="text-lg font-semibold">
          <T text="Add a user" />
        </h2>
        <AddUserForm />
      </section>
    </div>
  );
}

export default function UsersPage() {
  return (
    <>
      <PageHeader title="Users" description="Each user has their own API keys, voices and audio. Nobody sees another user's." />
      <Suspense fallback={<PageSkeleton />}>
        <Users />
      </Suspense>
    </>
  );
}
