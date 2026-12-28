import "server-only";
import { isOpen } from "@/lib/computer/isOpen";
import type { AppText } from "@/lib/i18n/text";
import { LANGUAGE_CODES } from "@/lib/languages";
import { IS_CLOUD, MAX_READINGS } from "@/lib/limits";
import { splitText } from "@/lib/tts/splitText";
import { z } from "@/lib/zod";
import { JOB_RESULTS, type ComputerJob } from "@/types/computer.types";
import type { Connection, SpeechOptions } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { speakerSchema, stepSchema, type Step } from "./computerSteps.services";
import { wakeComputer } from "./linkedComputer.services";
import { ProviderError } from "./providers/http";
import { storage } from "./storage";
import { dropUpload } from "./uploads.services";
import { userKey } from "./userFolder";

// Work for a linked computer may take many minutes there, so it does not belong to one request: a
// job waits in this queue, the computer fetches it step by step, and the result appears in the
// app, also when the page is closed. What a job is made of is in computerSpeech, computerReadings
// and computerDubs, and how it is done is in computerWork.

const MAX_JOBS = 5;
const TITLE_LENGTH = 120;
// Short enough that the sound of a piece fits in what Vercel lets a computer send.
export const COMPUTER_PIECE_LENGTH = 400;
// Vercel ends every request after 5 minutes. Whatever is still being saved then was cut off.
const LONGEST_SAVE_MS = (IS_CLOUD ? 6 : 60) * 60_000;
// Uploads are gone after a day there.
const KEEP_RECORDING_MS = IS_CLOUD ? 23 * 60 * 60_000 : Infinity;

export const RECORDING_TOO_OLD: AppText = "A recording is only kept for one day, and that time is over. Choose it again.";

// ---- What is saved

const dubLineSchema = z.object({ speaker: z.number(), start: z.number(), end: z.number(), text: z.string(), translation: z.string(), translatedText: z.string().nullable().optional() });
export const dubLinesSchema = z.array(dubLineSchema);

const jobSchema = z.object({
  kind: z.enum(["speech", "dialogue"]).default("speech"),
  connectionId: z.string(),
  connectionName: z.string(),
  options: z.object({ modelId: z.string(), language: z.enum(LANGUAGE_CODES), speed: z.number() }),
  tempo: z.number(),
  // What is spoken.
  lines: z.array(z.object({ voice: speakerSchema, text: z.string() })),
  steps: z.array(stepSchema),
  // Set for a new version of older audio, of which some parts are used again.
  version: z
    .object({ audioId: z.uuid(), pieces: z.array(z.object({ voice: speakerSchema, text: z.string(), old: z.number().nullable() })) })
    .nullable()
    .default(null),
  // Set when a recording is written down. Its parts are timed in seconds.
  reading: z
    .object({
      parts: z.array(z.object({ start: z.number(), seconds: z.number() })),
      // Null when only the text is wanted. The lines are there once everything is heard.
      dub: z.object({ from: z.enum(LANGUAGE_CODES), to: z.enum(LANGUAGE_CODES), translatorId: z.string().nullable(), lines: dubLinesSchema.nullable() }).nullable(),
    })
    .nullable()
    .default(null),
  // Set when the lines are put into a recording: when each one starts, and in how many pieces it is
  // spoken.
  dub: z
    .object({ keepsOriginal: z.boolean(), lines: z.array(z.object({ start: z.number(), pieces: z.number() })) })
    .nullable()
    .default(null),
});
export type Job = z.infer<typeof jobSchema>;

// The queue is read every second, so it only holds what the screen shows. The texts are apart.
const queueSchema = z.array(
  z.object({
    id: z.uuid(),
    makes: z.enum(JOB_RESULTS).default("audio"),
    at: z.number().default(0),
    sentAt: z.number().nullable().default(null),
    text: z.string(),
    languages: z
      .object({ from: z.enum(LANGUAGE_CODES), to: z.enum(LANGUAGE_CODES) })
      .nullable()
      .default(null),
    done: z.number(),
    total: z.number(),
    problem: z.custom<AppText>().nullable(),
    clone: z
      .object({ name: z.string(), voiceId: z.string().nullable(), sampleId: z.string().nullable().default(null) })
      .nullable()
      .default(null),
    recordingId: z.uuid().nullable().default(null),
    savingAt: z.number().nullable().default(null),
    stoppedBy: z.custom<AppText>().nullable().default(null),
    isSecondTry: z.boolean().default(false),
    isFinished: z.boolean().default(false),
  }),
);

const queueKey = (user: User) => userKey(user, "speech-queue.json");
const jobKey = (user: User, id: string) => userKey(user, "speech-jobs", `${z.uuid().parse(id)}.json`);
// What the computer listens to: the sample of a new voice, or a part of a recording.
const soundKey = (user: User, id: string, part: number | null) => userKey(user, "speech-jobs", `${z.uuid().parse(id)}-${part === null ? "sample" : `sound-${part}`}.json`);
const partKey = (user: User, id: string, index: number) => userKey(user, "speech-parts", `${z.uuid().parse(id)}-${index}.json`);
const resultKey = (user: User, id: string) => userKey(user, "computer-results", `${z.uuid().parse(id)}.json`);

const saveBytes = async (key: string, bytes: Buffer) => storage.changeJson(key, () => bytes.toString("base64"));
const readBytes = async (key: string) => Buffer.from(z.string().parse(await storage.readJson(key)), "base64");

export const saveSound = async (user: User, id: string, part: number | null, sound: Buffer) => saveBytes(soundKey(user, id, part), sound);
export const readSound = async (user: User, id: string, part: number | null) => readBytes(soundKey(user, id, part));

export const readJob = async (user: User, id: string) => jobSchema.safeParse(await storage.readJson(jobKey(user, id))).data;
export const saveJob = async (user: User, id: string, job: Job) => storage.changeJson(jobKey(user, id), () => job);

// What came out of a step: audio, or something in JSON.
export const saveSpokenPart = async (user: User, id: string, index: number, audio: Buffer) => saveBytes(partKey(user, id, index), audio);
export const readSpokenPart = async (user: User, id: string, index: number) => readBytes(partKey(user, id, index));
export const saveOutput = async (user: User, id: string, index: number, output: unknown) => storage.changeJson(partKey(user, id, index), () => output);
export const readOutput = async (user: User, id: string, index: number) => storage.readJson(partKey(user, id, index));

// What stays when a job is finished, until the user has looked at it.
export const saveResult = async (user: User, id: string, result: unknown) => storage.changeJson(resultKey(user, id), () => result);
export const readResult = async (user: User, id: string) => storage.readJson(resultKey(user, id));

// ---- The queue

const isReading = ({ makes }: Pick<ComputerJob, "makes">) => makes === "text" || makes === "lines";

export const describeLoss = (job: Pick<ComputerJob, "makes">): AppText =>
  isReading(job) ? "The recording could not be written down. Send it again." : "The audio could not be generated or saved.";

// Whether it has to be put together again, because that did not come to an end.
export const isCutOff = (job: ComputerJob) => isOpen(job) && job.savingAt !== null && job.savingAt < Date.now() - LONGEST_SAVE_MS;
const toQueue = (saved: unknown): ComputerJob[] =>
  (queueSchema.safeParse(saved).data ?? []).map((job) => (isCutOff(job) && job.isSecondTry ? { ...job, problem: describeLoss(job) } : job));

export const readQueue = async (user: User) => toQueue(await storage.readJson(queueKey(user)));

export const changeQueue = async (user: User, change: (jobs: ComputerJob[]) => ComputerJob[] | null) =>
  storage.changeJson(queueKey(user), (saved) => change(toQueue(saved)));

export const updateEntry = async (user: User, id: string, change: Partial<ComputerJob>) =>
  changeQueue(user, (jobs) => jobs.map((job) => (job.id === id ? { ...job, ...change } : job)));

// The one that the computer works on. What the app itself still puts together does not need it.
export const findWaiting = (jobs: ComputerJob[]) => jobs.find((job) => isOpen(job) && job.savingAt === null);

// Everything that is only needed while the computer works on it.
export const removeWorkFiles = async (user: User, { id, total }: Pick<ComputerJob, "id" | "total">) => {
  const indexes = Array.from({ length: total }, (_, index) => index);
  await storage.remove(jobKey(user, id), soundKey(user, id, null), ...indexes.flatMap((index) => [partKey(user, id, index), soundKey(user, id, index)]));
};

export const removeResult = async (user: User, id: string) => storage.remove(resultKey(user, id));

const removeTraces = async (user: User, job: ComputerJob, others: ComputerJob[]) => {
  await removeWorkFiles(user, job);
  await removeResult(user, job.id);
  const { recordingId } = job;
  if (recordingId && !others.some((other) => other.recordingId === recordingId)) await dropUpload(user, recordingId);
};

export const removeJob = async (user: User, id: string) => {
  const jobs = await readQueue(user);
  const job = jobs.find((item) => item.id === id);
  if (!job) return;
  await changeQueue(user, (current) => current.filter((item) => item.id !== id));
  await removeTraces(
    user,
    job,
    jobs.filter((item) => item.id !== id),
  );
};

// Whether the recording that it needs may be gone.
export const isTooOld = ({ recordingId, at }: ComputerJob) => recordingId !== null && at < Date.now() - KEEP_RECORDING_MS;

// What nobody needs once there is this new job.
const findOutdated = (jobs: ComputerJob[], entry: ComputerJob) => {
  const readings = jobs.filter(({ makes, isFinished }) => isFinished && makes === entry.makes && isReading(entry));
  const surplus = readings.slice(0, Math.max(0, readings.length + 1 - MAX_READINGS));
  // The screen only shows the newest voice, or why it failed.
  return jobs.filter((job) => (entry.clone && job.clone && !isOpen(job)) || (job.isFinished && isTooOld(job)) || surplus.includes(job));
};

interface NewJob extends Pick<ComputerJob, "id" | "makes" | "text">, Partial<Pick<ComputerJob, "clone" | "recordingId" | "languages">> {}

export const addJob = async (user: User, { text, clone = null, recordingId = null, languages = null, ...about }: NewJob, job: Job) => {
  const now = Date.now();
  const entry: ComputerJob = {
    ...about,
    at: now,
    sentAt: now,
    text: text.slice(0, TITLE_LENGTH),
    languages,
    done: 0,
    total: job.steps.length,
    problem: null,
    clone,
    recordingId,
    savingAt: null,
    stoppedBy: null,
    isSecondTry: false,
    isFinished: false,
  };
  await saveJob(user, entry.id, job);
  let isFull = false;
  let outdated: ComputerJob[] = [];
  await changeQueue(user, (jobs) => {
    isFull = jobs.filter(isOpen).length >= MAX_JOBS;
    if (isFull) return null;
    outdated = findOutdated(jobs, entry);
    const sameRecording = jobs.filter((other) => recordingId !== null && other.recordingId === recordingId);
    return [...jobs, { ...entry, at: Math.min(entry.at, ...sameRecording.map(({ at }) => at)) }];
  });
  if (isFull) {
    await removeTraces(user, entry, await readQueue(user));
    throw new ProviderError({ key: "Your computer already has {count} things to do. Wait for one to finish, or cancel one.", values: { count: MAX_JOBS } });
  }
  // Only now, because a job that is refused must not cost anything.
  for (const { id } of outdated) await removeJob(user, id);
  // Also gives VoiceStudio another chance when it did not start before.
  await wakeComputer(user, "start");
};

// ---- What jobs have in common

export interface JobSetup {
  connection: Pick<Connection, "id" | "name">;
  options: SpeechOptions;
  tempo: number;
}

export const toJob = ({ connection, options, tempo }: JobSetup, work: Pick<Job, "steps"> & Partial<Job>): Job => ({
  kind: "speech",
  connectionId: connection.id,
  connectionName: connection.name,
  options,
  tempo,
  lines: [],
  version: null,
  reading: null,
  dub: null,
  ...work,
});

export const toSpeakSteps = (lines: Job["lines"]): Step[] =>
  lines.flatMap(({ voice, text }) => splitText(text, COMPUTER_PIECE_LENGTH).map((piece) => ({ do: "speak" as const, voice, text: piece })));

// How much of the work of a job could be saved.
export interface SavedWork {
  made: number;
  total: number;
  // What went wrong with it, although everything was made.
  problem: AppText | null;
}
