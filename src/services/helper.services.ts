import "server-only";
import { HELPER_VERSION } from "@/lib/computer/helperVersion";
import type { Computer } from "@/lib/local/computer";
import type { HelperAnswer, HelperOrders, StudioPower } from "@/types/computer.types";
import type { User } from "@/types/user.types";
import { listCalls, saveCallAnswer } from "./computerCalls.services";
import { findWaiting, isPieceId, nextPiece, readQueue, savePieceAnswer, stopJob } from "./computerSpeech.services";
import { recordReport, restComputer, type SavedComputer } from "./linkedComputer.services";

// What the helper program on a linked computer has to do next. It only passes requests on to
// VoiceStudio, so new abilities are added here and not on everybody's computer.

// A helper that finishes something asks again at once, so one that is busy can take its time.
const WAIT_SECONDS = { watched: 1, busy: 4, idle: 20 };

interface HelperReport {
  studio: StudioPower;
  facts: Computer | null;
  // The tasks it is still working on.
  busy: string[];
}

const NO_STUDIO = {
  missing: "VoiceStudio is not installed on your computer. Install it on the page On your computer.",
  broken: "VoiceStudio did not start. Open it on your computer to see what it says.",
} as const;

export const giveOrders = async (user: User, computer: SavedComputer, { studio, facts, busy }: HelperReport): Promise<HelperOrders> => {
  const [given, calls, queue] = await Promise.all([recordReport(user, computer, { studio, facts }), listCalls(user, busy), readQueue(user)]);
  const waiting = findWaiting(queue);
  if (waiting && !given && (studio === "missing" || studio === "broken")) await stopJob(user, waiting, NO_STUDIO[studio]);

  const piece = waiting && studio === "on" ? await nextPiece(user, waiting, busy) : null;
  const command = given ?? (waiting && studio === "off" ? "start" : null);
  const isWatched = computer.activeUntil > Date.now();
  const isUnused = !isWatched && !waiting && calls.length === 0 && busy.length === 0 && !command;
  return {
    tasks: piece ? [...calls, piece] : calls,
    command,
    // Somebody who waits for a page does not wait for a long text first.
    waitSeconds: busy.some(isPieceId) && !isWatched ? WAIT_SECONDS.busy : WAIT_SECONDS.watched,
    isIdle: isUnused && (await restComputer(user)),
    idleSeconds: WAIT_SECONDS.idle,
    wake: computer.wake,
    newestVersion: HELPER_VERSION,
  };
};

export const takeAnswer = async (user: User, taskId: string, answer: HelperAnswer) =>
  isPieceId(taskId) ? savePieceAnswer(user, taskId, answer) : saveCallAnswer(user, taskId, answer);
