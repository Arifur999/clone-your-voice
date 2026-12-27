import type { SpeechJob } from "@/types/computer.types";

// The computer is still making it, or it waits for its turn.
export const isOpen = ({ problem, isFinished }: SpeechJob) => !problem && !isFinished;
