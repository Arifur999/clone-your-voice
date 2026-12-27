import type { AppText } from "@/lib/i18n/text";

// How far one model is in VoiceStudio.
export type ModelState =
  | { step: "download" }
  // Null while it is not known how much there is to download.
  | { step: "downloading"; percent: number | null }
  | { step: "failed"; reason: AppText }
  | { step: "blocked"; reason: AppText }
  | { step: "ready" };

// What somebody has to agree to before a model speaks for them.
export interface ModelTerms {
  // Belongs to exactly these terms. VoiceStudio does not take it once they have changed.
  fingerprint: string;
  kind: "noncommercial" | "conditions" | "unknown";
  license: string;
  maker: string | null;
  // The page with the whole text.
  url: string | null;
}

export interface RunningStudio {
  isRunning: true;
  // By model id.
  models: Record<string, ModelState>;
  // Only of the models whose terms nobody agreed to yet on that computer.
  terms: Record<string, ModelTerms>;
  listening: Record<string, ModelState>;
  // True when any speech-to-text model is there, also one that this app does not suggest.
  canListen: boolean;
  // The models that this app speaks with, the last chosen one first.
  inUse: string[];
}

interface StoppedStudio {
  isRunning: false;
  reason: AppText;
  // True when it is known to be there, so nobody has to install it again.
  isInstalled?: boolean;
}

export type Studio = RunningStudio | StoppedStudio;

export const isDownloading = (studio: Studio) =>
  studio.isRunning && [...Object.values(studio.models), ...Object.values(studio.listening)].some(({ step }) => step === "downloading");
