"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

// `hasNews` is true when a linked computer has a model that the website does not know yet. Then
// the computer is asked for its lists once, so that every page can offer it.
export function useNewLists(hasNews: boolean) {
  const router = useRouter();
  const hasAsked = useRef(false);

  useEffect(() => {
    const isAsked = hasAsked.current;
    hasAsked.current = hasNews;
    if (!hasNews || isAsked) return;
    void fetch("/api/computer/lists", { method: "POST" }).then(
      ({ ok }) => ok && router.refresh(),
      () => undefined,
    );
  }, [hasNews, router]);
}
