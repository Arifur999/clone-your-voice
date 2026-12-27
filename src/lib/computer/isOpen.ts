import type { ComputerJob } from "@/types/computer.types";

// The computer is still making it, or it waits for its turn.
export const isOpen = ({ problem, isFinished }: ComputerJob) => !problem && !isFinished;
