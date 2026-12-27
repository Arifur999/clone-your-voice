import type { AppText } from "@/lib/i18n/text";

// How far the files of a model are.
export type FileState =
  | { step: "download" }
  // Null while it is not known how much there is to download.
  | { step: "downloading"; percent: number | null; canCancel?: boolean }
  | { step: "failed"; reason: AppText }
  | { step: "ready"; canDelete?: boolean };

// How far one model is in VoiceStudio.
export type ModelState =
  | FileState
  // Nothing on this page makes it speak. `guide` says how it is done by hand, and its files can be
  // downloaded before that.
  | { step: "blocked"; reason: AppText; guide?: string; files?: FileState };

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

export const MODEL_KINDS = ["speech", "listening", "translation", "speakers", "other"] as const;

// Something in VoiceStudio's own list that this app has no page of its own for.
export interface OtherModel {
  // Its name on Hugging Face.
  id: string;
  name: string;
  kind: (typeof MODEL_KINDS)[number];
  sizeGb: number | null;
  state: FileState;
  terms: ModelTerms | null;
}

export interface RunningStudio {
  isRunning: true;
  // By model id.
  models: Record<string, ModelState>;
  // Only of the models whose terms nobody agreed to yet on that computer.
  terms: Record<string, ModelTerms>;
  listening: Record<string, ModelState>;
  others: OtherModel[];
  // True when a speech-to-text model is there that cloning can use.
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
  studio.isRunning &&
  [...Object.values(studio.models), ...Object.values(studio.listening), ...studio.others.map(({ state }) => state)].some(
    (state) => (state.step === "blocked" ? state.files : state)?.step === "downloading",
  );

export const isDownloaded = (studio: Studio, modelId: string) => studio.isRunning && studio.models[modelId]?.step === "ready";

// True when a model can speak that is not in the lists of the app yet.
export const hasNewModel = (studio: Studio) =>
  studio.isRunning && Object.entries(studio.models).some(([id, { step }]) => step === "ready" && !studio.terms[id] && !studio.inUse.includes(id));

// The downloaded model that the app speaks with, once somebody agreed to its terms.
export const findChosen = (studio: Studio) =>
  studio.isRunning ? studio.inUse.find((id) => studio.models[id]?.step === "ready" && !studio.terms[id]) : undefined;
