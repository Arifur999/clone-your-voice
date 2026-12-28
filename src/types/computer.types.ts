import type { AppText } from "@/lib/i18n/text";
import type { LanguageCode } from "@/lib/languages";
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

// What a computer makes: audio, the text of a recording, the lines for a dub of one, or that dub.
export const JOB_RESULTS = ["audio", "text", "lines", "dub"] as const;

// Something that a computer still has to do. A new voice counts as audio.
export interface ComputerJob {
  id: string;
  makes: (typeof JOB_RESULTS)[number];
  // When it was added, or sooner when an earlier job uses the same recording: how old that is.
  at: number;
  // When it was added. Null for one from before this was kept.
  sentAt: number | null;
  // The start of the text, or the name of the new voice or of the recording.
  text: string;
  // Of the lines for a dub. Null for anything else.
  languages: { from: LanguageCode; to: LanguageCode } | null;
  done: number;
  total: number;
  // Why it stopped. Null while it waits or runs.
  problem: AppText | null;
  // Set when it makes a voice first. The id is there once the computer has made it. A voice from
  // a sample that the user keeps is saved by itself.
  clone: { name: string; voiceId: string | null; sampleId: string | null } | null;
  // The upload that it needs, which is kept as long as a job needs it.
  recordingId: string | null;
  // When the app began to put the finished parts together. Null before that.
  savingAt: number | null;
  // Why only some parts are put together. Null when all of them are.
  stoppedBy: AppText | null;
  // True when putting them together went wrong before.
  isSecondTry: boolean;
  // What the user still has to look at stays in the list when it is finished: a voice that is not
  // saved, a text, and the lines for a dub.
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
  // How often it asks then, so how long it may take until it answers.
  lookSeconds: number;
  // Null until it has told.
  studio: StudioPower | null;
  facts: Computer | null;
  jobs: ComputerJob[];
  // When something that it made was saved last. A short job may begin and end between two looks.
  madeAt: number;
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
