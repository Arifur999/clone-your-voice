import Link from "next/link";
import { T } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-lg font-semibold">
        <T text="Page not found" />
      </h1>
      <Button asChild>
        <Link href="/">
          <T text="Go to Voice TTS" />
        </Link>
      </Button>
    </main>
  );
}
