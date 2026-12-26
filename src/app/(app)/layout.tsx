import { AudioLines } from "lucide-react";
import { Suspense } from "react";
import { AppNav } from "@/components/shared/AppNav";
import { T } from "@/components/shared/Language";
import { LanguageSwitch } from "@/components/shared/LanguageSwitch";
import { Button } from "@/components/ui/button";
import { getUser } from "@/lib/auth";

async function UserName() {
  const user = await getUser();
  return <p className="hidden truncate text-sm text-muted-foreground sm:block">{user?.name}</p>;
}

async function UserNav() {
  const user = await getUser();
  return <AppNav isOwner={user?.isOwner ?? false} />;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex h-14 w-full max-w-4xl items-center gap-2 px-4">
          <p className="mr-auto flex shrink-0 items-center gap-2 font-semibold">
            <AudioLines className="size-5 text-primary" aria-hidden="true" />
            Voice TTS
          </p>
          <Suspense>
            <UserName />
          </Suspense>
          <LanguageSwitch />
          <form action="/logout" method="post">
            <Button type="submit" variant="ghost" size="sm">
              <T text="Sign out" />
            </Button>
          </form>
        </div>
        <Suspense fallback={<AppNav isOwner={false} />}>
          <UserNav />
        </Suspense>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">{children}</main>
    </>
  );
}
