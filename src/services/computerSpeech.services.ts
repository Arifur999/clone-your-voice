import "server-only";
import { randomUUID } from "node:crypto";
import { isOpen } from "@/lib/computer/isOpen";
import type { AppText } from "@/lib/i18n/text";
import { LANGUAGE_CODES } from "@/lib/languages";
import { logger } from "@/lib/logger";
import { splitText } from "@/lib/tts/splitText";
import { z } from "@/lib/zod";
import type { HelperAnswer, HelperTask, SpeechJob } from "@/types/computer.types";
import type { Connection, SpeechOptions } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { assertRoom } from "./budget.services";
import { toTask } from "./computerCalls.services";
import { addClonedVoice } from "./computerLists.services";
import { FIRST_CLONE_STEP, readAnswer, speakerSchema, stepSchema, toRequest, type Step } from "./computerSteps.services";
import { checkTools, toMp3 } from "./ffmpeg.services";
import { atTempo, saveSpeech } from "./generations.services";
import { wakeComputer } from "./linkedComputer.services";
import { ProviderError } from "./providers/http";
import { toSample } from "./providers/voicestudio";
import type { SpokenLine } from "./speakPieces.services";
import { storage } from "./storage";
import { userKey } from "./userFolder";

// Speech and new voices made on a linked computer. That may take many minutes there, so it does
// not belong to one request: a job waits in a queue, the computer fetches it step by step, and
// the finished audio appears in the history, also when the page is closed.

const MAX_JOBS = 5;
// Short enough that the sound of a piece fits in what Vercel lets a computer send.
const PIECE_LENGTH = 400;
const TITLE_LENGTH = 120;
// A slow computer may need many minutes for one step.
const TIMEOUT_MS = 30 * 60_000;

const lineSchema = z.object({ voice: speakerSchema, text: z.string() });
type Line = z.infer<typeof lineSchema>;
const jobSchema = z.object({
  kind: z.enum(["speech", "dialogue"]),
  connectionId: z.string(),
  connectionName: z.string(),
  options: z.object({ modelId: z.string(), language: z.enum(LANGUAGE_CODES), speed: z.number() }),
  tempo: z.number(),
  lines: z.array(lineSchema),
  steps: z.array(stepSchema),
});
type Job = z.infer<typeof jobSchema>;

// The queue is read every second, so it only holds what the screen shows. The texts are apart.
const queueSchema = z.array(
  z.object({
    id: z.uuid(),
    text: z.string(),
    done: z.number(),
    total: z.number(),
    problem: z.custom<AppText>().nullable(),
    clone: z.object({ name: z.string(), voiceId: z.string().nullable() }).nullable().default(null),
    isFinished: z.boolean().default(false),
  }),
);

const queueKey = (user: User) => userKey(user, "speech-queue.json");
const jobKey = (user: User, id: string) => userKey(user, "speech-jobs", `${z.uuid().parse(id)}.json`);
const sampleKey = (user: User, id: string) => userKey(user, "speech-jobs", `${z.uuid().parse(id)}-sample.json`);
const partKey = (user: User, id: string, index: number) => userKey(user, "speech-parts", `${z.uuid().parse(id)}-${index}.json`);

const saveBytes = async (key: string, bytes: Buffer) => storage.changeJson(key, () => bytes.toString("base64"));
const readBytes = async (key: string) => Buffer.from(z.string().parse(await storage.readJson(key)), "base64");

const toQueue = (saved: unknown): SpeechJob[] => queueSchema.safeParse(saved).data ?? [];
export const readQueue = async (user: User) => toQueue(await storage.readJson(queueKey(user)));

const changeQueue = async (user: User, change: (jobs: SpeechJob[]) => SpeechJob[] | null) =>
  storage.changeJson(queueKey(user), (saved) => change(toQueue(saved)));

const removeFiles = async (user: User, { id, total }: Pick<SpeechJob, "id" | "total">) =>
  storage.remove(jobKey(user, id), sampleKey(user, id), ...Array.from({ length: total }, (_, index) => partKey(user, id, index)));

export const findWaiting = (jobs: SpeechJob[]) => jobs.find(isOpen);

// ---- Adding a job

interface Setup {
  connection: Connection;
  options: SpeechOptions;
  tempo: number;
}

const toSpeakSteps = (lines: Line[]): Step[] =>
  lines.flatMap(({ voice, text }) => splitText(text, PIECE_LENGTH).map((piece) => ({ do: "speak" as const, voice, text: piece })));

const addJob = async (user: User, { id, text, clone }: Pick<SpeechJob, "id" | "text" | "clone">, job: Job) => {
  const entry: SpeechJob = { id, text: text.slice(0, TITLE_LENGTH), done: 0, total: job.steps.length, problem: null, clone, isFinished: false };
  await storage.changeJson(jobKey(user, id), () => job);
  let isFull = false;
  await changeQueue(user, (jobs) => {
    isFull = jobs.filter(isOpen).length >= MAX_JOBS;
    // The screen only shows the newest voice, or why it failed.
    return isFull ? null : [...jobs.filter((job) => !(clone && job.clone) || isOpen(job)), entry];
  });
  if (isFull) {
    await removeFiles(user, entry);
    throw new ProviderError({ key: "Your computer already has {count} texts waiting. Wait for one to finish, or cancel one.", values: { count: MAX_JOBS } });
  }
  // Also gives VoiceStudio another chance when it did not start before.
  await wakeComputer(user, "start");
};

export const queueSpeech = async (user: User, { kind, connection, options, tempo, lines: spoken }: Setup & { kind: Job["kind"]; lines: SpokenLine[] }) => {
  await assertRoom(user);
  await checkTools();
  const lines = spoken.map(({ voice: { id, name }, text }) => ({ voice: { id, name }, text }));
  const entry = { id: randomUUID(), text: lines.map(({ text }) => text).join(" "), clone: null };
  await addJob(user, entry, { kind, connectionId: connection.id, connectionName: connection.name, options, tempo, lines, steps: toSpeakSteps(lines) });
};

interface CloneInput extends Setup {
  name: string;
  clip: File;
  // Spoken in the new voice. May be empty.
  text: string;
}

export const queueClone = async (user: User, { connection, options, tempo, name, clip, text }: CloneInput) => {
  await assertRoom(user);
  await checkTools();
  const sample = await toSample(clip);
  const id = randomUUID();
  await saveBytes(sampleKey(user, id), sample);
  // The computer gives the voice its id.
  const lines = text ? [{ voice: { id: "", name }, text }] : [];
  await addJob(
    user,
    { id, text: name, clone: { name, voiceId: null } },
    { kind: "speech", connectionId: connection.id, connectionName: connection.name, options, tempo, lines, steps: [FIRST_CLONE_STEP, ...toSpeakSteps(lines)] },
  );
};

export const cancelSpeech = async (user: User, id: string) => {
  const job = (await readQueue(user)).find((item) => item.id === id);
  if (!job) return;
  await changeQueue(user, (jobs) => jobs.filter((item) => item.id !== id));
  await removeFiles(user, job);
};

// Once a new voice is saved or deleted, the clone page does not have to show it again.
export const forgetNewVoice = async (user: User, voiceId: string) =>
  changeQueue(user, (jobs) => {
    const others = jobs.filter(({ isFinished, clone }) => !(isFinished && clone?.voiceId === voiceId));
    return others.length < jobs.length ? others : null;
  });

// ---- Working on it

const STEP_ID = /^([0-9a-f-]{36})_(\d+)$/;
export const isStepId = (id: string) => STEP_ID.test(id);
const readJob = async (user: User, id: string) => jobSchema.safeParse(await storage.readJson(jobKey(user, id))).data;

// The next step, unless the computer is already doing it.
export const nextStep = async (user: User, waiting: SpeechJob, busy: string[]): Promise<HelperTask | null> => {
  const id = `${waiting.id}_${waiting.done}`;
  if (busy.includes(id)) return null;
  const job = await readJob(user, waiting.id);
  const step = job?.steps[waiting.done];
  if (!job || !step) {
    await stopJob(user, waiting, "The audio could not be generated or saved.");
    return null;
  }
  const { path, ...request } = await toRequest(step, {
    options: job.options,
    name: waiting.clone?.name ?? "",
    readSample: async () => readBytes(sampleKey(user, waiting.id)),
  });
  return { id, ...(await toTask(path, { ...request, timeoutMs: TIMEOUT_MS })) };
};

// Saves the pieces that are spoken as one audio, and answers how many of them there are.
const saveSpoken = async (user: User, { id, done }: SpeechJob) => {
  const job = await readJob(user, id);
  const pieces = (job?.steps ?? []).flatMap((step, index) => (step.do === "speak" ? [{ voice: step.voice, text: step.text, index }] : []));
  const spoken = pieces.filter(({ index }) => index < done);
  if (job && spoken.length > 0) {
    const audio: Buffer[] = [];
    // One by one, because together they may be more than the database sends at once.
    for (const { index } of spoken) audio.push(await readBytes(partKey(user, id, index)));
    await saveSpeech(user, { ...job, modelId: job.options.modelId, lines: spoken.length === pieces.length ? job.lines : spoken, audio });
  }
  return { spoken: spoken.length, pieces: pieces.length };
};

const showProblem = async (user: User, job: SpeechJob, problem: AppText) => {
  await changeQueue(user, (jobs) => jobs.map((item) => (item.id === job.id ? { ...item, problem } : item)));
  await removeFiles(user, job);
};

export const stopJob = async (user: User, job: SpeechJob, reason: AppText) => {
  const { spoken, pieces } = await saveSpoken(user, job);
  await showProblem(
    user,
    job,
    spoken === 0 ? reason : { key: "Stopped after part {done} of {total}: {reason} The finished part is saved below.", values: { done: spoken, total: pieces, reason: { text: reason } } },
  );
};

const finishJob = async (user: User, job: SpeechJob) => {
  await saveSpoken(user, job);
  await changeQueue(user, (jobs) => (job.clone ? jobs.map((item) => (item.id === job.id ? { ...item, isFinished: true } : item)) : jobs.filter((item) => item.id !== job.id)));
  await removeFiles(user, job);
};

// Puts in what an answer brought: more steps, and the voice that the pieces are spoken with.
const applyResult = (job: Job, index: number, next: Step[], voiceId: string | undefined): Job => {
  const nameVoice = <T extends { voice: Line["voice"] }>(item: T): T => (voiceId ? { ...item, voice: { ...item.voice, id: voiceId } } : item);
  return {
    ...job,
    lines: job.lines.map(nameVoice),
    steps: [...job.steps.slice(0, index + 1), ...next, ...job.steps.slice(index + 1).map((step) => (step.do === "speak" ? nameVoice(step) : step))],
  };
};

// An answer may come twice, or after the job was cancelled. Only the step that is next counts.
export const saveStepAnswer = async (user: User, taskId: string, answer: HelperAnswer) => {
  const [, id, number] = taskId.match(STEP_ID) ?? [];
  const index = Number(number);
  const isNext = (item: SpeechJob) => item.id === id && item.done === index && isOpen(item);
  const waiting = (await readQueue(user)).find(isNext);
  if (!waiting) return;

  try {
    const job = await readJob(user, waiting.id);
    const step = job?.steps[index];
    if (!job || !step) return;
    const result = readAnswer(step, answer);
    if ("problem" in result) return await stopJob(user, waiting, result.problem);

    const { next = [], voiceId } = result;
    if (step.do === "speak") await saveBytes(partKey(user, waiting.id, index), await atTempo(await toMp3(answer.body), job.tempo));
    if (voiceId && waiting.clone) await addClonedVoice(user, { id: voiceId, name: waiting.clone.name });
    // The same answer that came a moment earlier may have changed the steps already.
    const isApplied = job.steps.length !== waiting.total;
    const changed = isApplied ? job : applyResult(job, index, next, voiceId);
    if (next.length > 0 || voiceId) await storage.changeJson(jobKey(user, waiting.id), () => changed);

    const after: SpeechJob = { ...waiting, done: index + 1, total: changed.steps.length, clone: waiting.clone && { ...waiting.clone, voiceId: voiceId ?? waiting.clone.voiceId } };
    let isMine = false;
    let isCancelled = false;
    await changeQueue(user, (jobs) => {
      isMine = jobs.some(isNext);
      isCancelled = !jobs.some((item) => item.id === waiting.id);
      return isMine ? jobs.map((item) => (isNext(item) ? after : item)) : null;
    });
    if (isCancelled) await removeFiles(user, after);
    if (isMine && after.done === after.total) await finishJob(user, after);
  } catch (error) {
    logger.error("Work of a computer could not be saved", { reason: error instanceof Error ? error.message : "unknown" });
    await showProblem(user, waiting, error instanceof ProviderError ? error.text : "The audio could not be generated or saved.");
  }
};
