"use client";

import { useEffect, useRef } from "react";

// Scrolls to what a linked computer finished while this page was open. It may take minutes, and
// by then its place is often outside the screen. Takes the ids of the elements.
export function useShowNewResults(ids: string[]) {
  const known = useRef(ids);

  useEffect(() => {
    const added = ids.find((id) => !known.current.includes(id));
    known.current = ids;
    // The page must not move under somebody who is writing.
    if (!added || document.activeElement instanceof HTMLTextAreaElement) return;
    document.getElementById(added)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [ids]);
}
