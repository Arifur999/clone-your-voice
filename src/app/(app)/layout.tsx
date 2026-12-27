import { Suspense } from "react";
import { AppHeader } from "@/components/shared/AppHeader";
import { ConnectDesktop } from "@/components/shared/ConnectDesktop";
import { getUser } from "@/lib/auth";
import { canUseStudio } from "@/services/localStudio.services";

async function UserHeader() {
  const user = await getUser();
  return <AppHeader userName={user?.name} isOwner={user?.isOwner} />;
}

// On the computer that this website runs on itself there is nothing to connect.
async function ConnectThisComputer() {
  const user = await getUser();
  return user && !canUseStudio(user) && <ConnectDesktop />;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 lg:flex">
      <Suspense fallback={<AppHeader />}>
        <UserHeader />
      </Suspense>
      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-4xl px-4 py-8">
          <Suspense>
            <ConnectThisComputer />
          </Suspense>
          {children}
        </div>
      </main>
    </div>
  );
}
