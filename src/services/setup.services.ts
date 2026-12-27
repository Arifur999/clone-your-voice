import "server-only";
import type { Computer } from "@/lib/local/computer";
import type { SetupStep } from "@/lib/local/setup";
import { findChosen, type Studio } from "@/lib/local/studio";
import type { ComputerView } from "@/types/computer.types";
import type { User } from "@/types/user.types";
import { readComputer } from "./computer.services";
import { readLists } from "./computerLists.services";
import { readComputerView } from "./computerStudio.services";
import { findComputer } from "./linkedComputer.services";
import { canUseStudio, readStudio } from "./localStudio.services";

// How far the setup is, for the pages under "On your computer".

export type Setup = { steps: SetupStep[] } & (
  | // The app runs on the user's own computer.
  { kind: "own"; computer: Computer; studio: Studio }
  | { kind: "linked"; computer: ComputerView }
  | { kind: "none" }
);

const readOwnSetup = async (user: User): Promise<Setup> => {
  const [computer, studio] = await Promise.all([readComputer(), readStudio(user)]);
  return {
    kind: "own",
    computer,
    studio,
    steps: [
      { id: "studio", isDone: studio.isRunning },
      { id: "model", isDone: findChosen(studio) !== undefined },
      { id: "listening", isDone: studio.isRunning && studio.canListen },
    ],
  };
};

export const readSetup = async (user: User): Promise<Setup> => {
  if (canUseStudio(user)) return readOwnSetup(user);

  // From what the computer told before. Asking it again would take seconds on every page.
  const [view, saved, lists] = await Promise.all([readComputerView(user), findComputer(user), readLists(user)]);
  const steps: SetupStep[] = [
    { id: "link", isDone: view !== null },
    { id: "studio", isDone: view?.studio === "on" || view?.studio === "off" || view?.studio === "starting" },
    { id: "model", isDone: view !== null && lists.models.length > 0 },
    { id: "listening", isDone: saved !== null && saved.listedAt > 0 && saved.canListen },
    { id: "files", isDone: (view?.folders?.length ?? 0) > 0 },
  ];
  return view ? { kind: "linked", computer: view, steps } : { kind: "none", steps };
};

// How often a page looks how far a download is. A linked computer takes longer to answer.
export const REFRESH_MS = { own: 4_000, linked: 10_000 };

// VoiceStudio on the linked computer, which is only asked when it is on.
export const readLinkedStudio = async (user: User, { isOnline, studio }: ComputerView): Promise<Studio> => {
  if (isOnline && studio === "on") {
    const answer = await readStudio(user);
    // It may just have been turned off. That does not mean it has to be installed again.
    return answer.isRunning ? answer : { ...answer, isInstalled: true };
  }
  if (!isOnline) return { isRunning: false, isInstalled: studio !== "missing", reason: "As soon as the computer answers, you can download models here." };
  if (studio === "missing") return { isRunning: false, isInstalled: false, reason: "Install VoiceStudio first, one step back." };
  if (studio === "setup") return { isRunning: false, isInstalled: true, reason: "VoiceStudio waits for one click on that computer. One step back you see which." };
  return { isRunning: false, isInstalled: true, reason: "Turn VoiceStudio on first. Then you can download models here." };
};
