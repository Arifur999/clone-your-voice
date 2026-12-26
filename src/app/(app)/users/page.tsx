import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { AddUserForm } from "@/components/modules/Users/AddUserForm";
import { SignUpSwitch } from "@/components/modules/Users/SignUpSwitch";
import { UserCard } from "@/components/modules/Users/UserCard";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { requireOwner } from "@/lib/auth";
import { getSettings } from "@/services/settings.services";
import { listUsers } from "@/services/users.services";

export const metadata: Metadata = { title: "Users" };

async function Users() {
  await requireOwner();
  // Whether an invite is too old depends on the current time.
  await io();
  const [users, { isSignUpOpen }] = await Promise.all([listUsers(), getSettings()]);

  return (
    <div className="space-y-8">
      <SignUpSwitch isOpen={isSignUpOpen} />
      {users.length > 0 && (
        <ul className="space-y-3">
          {users.map((user) => (
            <UserCard key={user.id} user={user} />
          ))}
        </ul>
      )}
      <section aria-labelledby="add-title" className="space-y-4">
        <h2 id="add-title" className="text-lg font-semibold">
          Add a user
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
