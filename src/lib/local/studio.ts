import type { AppText } from "@/lib/i18n/text";

// How far one model is in VoiceStudio.
export type ModelState =
  | { step: "download" }
  // Null while it is not known how much there is to download.
  | { step: "downloading"; percent: number | null }
  | { step: "failed"; reason: AppText }
  | { step: "blocked"; reason: AppText }
  | { step: "ready" };

export interface RunningStudio {
  isRunning: true;
  // By model id.
  models: Record<string, ModelState>;
  listening: Record<string, ModelState>;
  // True when any speech-to-text model is there, also one that this app does not suggest.
  canListen: boolean;
  // The models that this app speaks with, the last chosen one first.
  inUse: string[];
}

export type Studio = RunningStudio | { isRunning: false; reason: AppText };

export const isDownloading = (studio: Studio) =>
  studio.isRunning && [...Object.values(studio.models), ...Object.values(studio.listening)].some(({ step }) => step === "downloading");
