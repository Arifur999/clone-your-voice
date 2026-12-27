"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { isOpen } from "@/lib/computer/isOpen";
import type { ComputerView } from "@/types/computer.types";

const ASK_MS = { busy: 2_500, calm: 8_000 };
// About 40 seconds. A computer that nobody used looks for work every 20.
const MAX_MISSES = 16;

// Undefined when the app could not be reached, and null when no computer is linked any more.
const askApp = async (): Promise<ComputerView | null | undefined> => {
  try {
    const response = await fetch("/api/computer", { method: "POST" });
    return response.ok ? ((await response.json()) as ComputerView | null) : undefined;
  } catch {
    return undefined;
  }
};

interface UseComputerOptions {
  // False while the screen does not need the computer. It is then left asleep.
  isNeeded: boolean;
  onChange: (before: ComputerView, after: ComputerView | null) => void;
}

// Follows a linked computer, and keeps it awake as long as the page is on the screen.
export function useComputer(given: ComputerView, { isNeeded, onChange }: UseComputerOptions) {
  const [asked, setAsked] = useState(given);
  const [misses, setMisses] = useState(0);
  // The page may have been refreshed since.
  const computer = asked.at > given.at ? asked : given;
  const isWorking = computer.jobs.some(isOpen);
  const isFollowed = isNeeded || isWorking;
  const waitMs = computer.isOnline && !isWorking && computer.studio !== "starting" ? ASK_MS.calm : ASK_MS.busy;

  const receive = useEffectEvent((next: ComputerView | null) => {
    onChange(computer, next);
    if (!next) return;
    setAsked(next);
    setMisses(next.isOnline ? 0 : misses + 1);
  });

  useEffect(() => {
    if (!isFollowed) return;
    let isOver = false;
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      const next = document.visibilityState === "visible" ? await askApp() : undefined;
      if (isOver) return;
      if (next !== undefined) receive(next);
      timer = setTimeout(look, waitMs);
    };
    void look();
    return () => {
      isOver = true;
      clearTimeout(timer);
    };
  }, [isFollowed, waitMs]);

  return { computer, isSilent: !computer.isOnline && misses >= MAX_MISSES };
}
