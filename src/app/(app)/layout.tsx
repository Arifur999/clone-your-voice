import { Suspense } from "react";
import { AppHeader } from "@/components/shared/AppHeader";
import { getUser } from "@/lib/auth";

async function UserHeader() {
  const user = await getUser();
  return <AppHeader userName={user?.name} isOwner={user?.isOwner} />;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 lg:flex">
      <Suspense fallback={<AppHeader />}>
        <UserHeader />
      </Suspense>
      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-4xl px-4 py-8">{children}</div>
      </main>
    </div>
  );
}
