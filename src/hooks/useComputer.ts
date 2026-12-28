"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { isOpen } from "@/lib/computer/isOpen";
import { tellDesktop } from "@/lib/desktop/bridge";
import type { ComputerView } from "@/types/computer.types";

const ASK_MS = { busy: 2_500, calm: 8_000 };
// A computer that nobody used gets the time of two looks for work to answer.
const mayBeSilent = ({ lookSeconds }: ComputerView) => (2 * lookSeconds * 1000) / ASK_MS.busy;

// Undefined when the app could not be reached, and null when no computer is linked any more.
const askApp = async (keepsAwake: boolean): Promise<ComputerView | null | undefined> => {
  try {
    const response = await fetch("/api/computer", keepsAwake ? { method: "POST" } : { cache: "no-store" });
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

// Follows a linked computer, and keeps it awake as long as the page is on the screen. One that is
// not needed is only looked at when somebody comes back to the page.
export function useComputer(given: ComputerView, { isNeeded, onChange }: UseComputerOptions) {
  const [asked, setAsked] = useState(given);
  const [misses, setMisses] = useState(0);
  // The page may have been refreshed since.
  const computer = asked.at > given.at ? asked : given;
  const isWorking = computer.jobs.some(isOpen);
  const isFollowed = isNeeded || isWorking;
  const isInstalling = computer.install !== null && !computer.install.hasFailed;
  const waitMs = computer.isOnline && !isWorking && !isInstalling && computer.studio !== "starting" ? ASK_MS.calm : ASK_MS.busy;

  const receive = useEffectEvent((next: ComputerView | null) => {
    onChange(computer, next);
    if (!next) return;
    setAsked(next);
    if (!isFollowed) return;
    setMisses(next.isOnline ? 0 : misses + 1);
    if (!next.isOnline) tellDesktop({ type: "look" });
  });

  useEffect(() => {
    let isOver = false;
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      const next = document.visibilityState === "visible" ? await askApp(isFollowed) : undefined;
      if (isOver) return;
      if (next !== undefined) receive(next);
      clearTimeout(timer);
      if (isFollowed) timer = setTimeout(look, waitMs);
    };
    if (isFollowed) void look();
    // Somebody comes back to the page.
    const lookNow = () => {
      if (document.visibilityState !== "visible") return;
      clearTimeout(timer);
      void look();
    };
    document.addEventListener("visibilitychange", lookNow);
    return () => {
      isOver = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", lookNow);
    };
  }, [isFollowed, waitMs]);

  return { computer, isSilent: !computer.isOnline && misses >= mayBeSilent(computer) };
}
