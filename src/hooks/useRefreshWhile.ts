import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Reads the page again every few seconds, for example to show how far a download is.
export function useRefreshWhile(isBusy: boolean, everyMs: number) {
  const router = useRouter();
  useEffect(() => {
    if (!isBusy) return;
    const timer = setInterval(() => router.refresh(), everyMs);
    return () => clearInterval(timer);
  }, [isBusy, everyMs, router]);
}
