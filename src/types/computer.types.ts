import type { AppText } from "@/lib/i18n/text";
import type { Computer } from "@/lib/local/computer";

// A computer that somebody linked to their account. The helper program on it asks this app for
// work, so nothing has to reach the computer from outside.

export const STUDIO_POWERS = ["on", "starting", "setup", "off", "missing", "broken"] as const;
export type StudioPower = (typeof STUDIO_POWERS)[number];
// "open" shows its window, for the person at that computer.
export type StudioCommand = "start" | "stop" | "open" | "install";

// How far the installation of VoiceStudio is on that computer.
export interface StudioInstall {
  // Of the download. Null after that.
  percent: number | null;
  hasFailed: boolean;
}

// Speech or a new voice that a computer still has to make.
export interface SpeechJob {
  id: string;
  // The start of the text, or the name of the new voice.
  text: string;
  done: number;
  total: number;
  // Why it stopped. Null while it waits or runs.
  problem: AppText | null;
  // Set when it makes a voice first. The id is there once the computer has made it. A voice from
  // a sample that the user keeps is saved by itself.
  clone: { name: string; voiceId: string | null; sampleId: string | null } | null;
  // Only a voice that is not saved stays in the list when it is finished, until something is
  // decided about it.
  isFinished: boolean;
}

// A folder that the user chose in the helper, on the computer itself. Nothing else can be seen.
export interface SharedFolder {
  id: string;
  name: string;
}

export interface SharedEntry {
  name: string;
  isFolder: boolean;
  // 0 for a folder.
  bytes: number;
}

// What the browser sees of a linked computer.
export interface ComputerView {
  // When this was read. The newest one counts.
  at: number;
  id: string;
  name: string;
  // It asked for work a moment ago. One that nobody uses asks less often, so it first counts as
  // not online.
  isOnline: boolean;
  // Null until it has told.
  studio: StudioPower | null;
  facts: Computer | null;
  jobs: SpeechJob[];
  // False when its voices and models should be asked again.
  hasFreshLists: boolean;
  // False when it has no speech-to-text model, which cloning needs.
  canListen: boolean;
  // Null when its helper is too old to show any.
  folders: SharedFolder[] | null;
  // Null when nothing is being installed.
  install: StudioInstall | null;
  // True when there is a newer helper than the one on it.
  hasOldHelper: boolean;
}

// ---- Between this app and the helper

// Something the helper asks VoiceStudio for.
export interface HelperTask {
  id: string;
  method: string;
  path: string;
  type: string | null;
  // In base64.
  body: string | null;
  timeoutSeconds: number;
}

export interface HelperOrders {
  tasks: HelperTask[];
  command: StudioCommand | null;
  // How long until it asks again.
  waitSeconds: number;
  // True when nobody uses the computer. It then only looks whether `wake` went up, which costs
  // this app nothing.
  isIdle: boolean;
  idleSeconds: number;
  wake: number;
  newestVersion: string;
}

export interface HelperAnswer {
  // 0 when VoiceStudio gave no answer at all, and `problem` says why.
  status: number;
  type: string | null;
  problem: HelperProblem | null;
  body: Buffer;
}

export const HELPER_PROBLEMS = ["unreachable", "timeout", "too-large", "not-allowed"] as const;
export type HelperProblem = (typeof HELPER_PROBLEMS)[number];
