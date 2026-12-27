import "server-only";
import { isOpen } from "@/lib/computer/isOpen";
import { CHANGE_LATER, describeStop, SAVED_BELOW } from "@/lib/describeStop";
import type { AppText } from "@/lib/i18n/text";
import { logger } from "@/lib/logger";
import type { ComputerJob, HelperAnswer, HelperTask } from "@/types/computer.types";
import type { User } from "@/types/user.types";
import { toTask } from "./computerCalls.services";
import { saveDub } from "./computerDubs.services";
import { addClonedVoice } from "./computerLists.services";
import { changeQueue, NOT_SAVED, readJob, readQueue, readSound, removeJob, removeWorkFiles, saveJob, saveOutput, saveSpokenPart, updateEntry, type Job } from "./computerQueue.services";
import { planLines, saveReading } from "./computerReadings.services";
import { saveSpoken } from "./computerSpeech.services";
import { readAnswer, toRequest, type Step } from "./computerSteps.services";
import { toMp3 } from "./ffmpeg.services";
import { atTempo } from "./generations.services";
import { outdateLists } from "./linkedComputer.services";
import { ProviderError } from "./providers/http";
import { saveVoice } from "./savedVoices.services";

// Doing the jobs in the queue: which step comes next, and what to do with its answer.

// A slow computer may need many minutes for one step.
const TIMEOUT_MS = 30 * 60_000;

const STEP_ID = /^([0-9a-f-]{36})_(\d+)$/;
export const isStepId = (id: string) => STEP_ID.test(id);

// The next step, unless the computer is already doing it.
export const nextStep = async (user: User, waiting: ComputerJob, busy: string[]): Promise<HelperTask | null> => {
  const id = `${waiting.id}_${waiting.done}`;
  if (busy.includes(id)) return null;
  const job = await readJob(user, waiting.id);
  const step = job?.steps[waiting.done];
  if (!job || !step) {
    await stopJob(user, waiting, NOT_SAVED);
    return null;
  }
  const { path, ...request } = await toRequest(step, {
    options: job.options,
    name: waiting.clone?.name ?? "",
    readSound: async (part) => readSound(user, waiting.id, part),
  });
  return { id, ...(await toTask(path, { ...request, timeoutMs: TIMEOUT_MS })) };
};

// ---- The end of a job

const showProblem = async (user: User, job: ComputerJob, problem: AppText) => {
  await updateEntry(user, job.id, { problem });
  await removeWorkFiles(user, job);
};

const keepForUser = async (user: User, job: ComputerJob) => {
  await updateEntry(user, job.id, { isFinished: true, problem: null });
  await removeWorkFiles(user, job);
};

// Saves what is made. `stoppedBy` is why the rest is missing, and null when nothing is.
const endJob = async (user: User, waiting: ComputerJob, stoppedBy: AppText | null) => {
  const job = await readJob(user, waiting.id);
  if (!job) return showProblem(user, waiting, stoppedBy ?? NOT_SAVED);
  if (job.reading) {
    const isSaved = await saveReading(user, waiting, job, job.reading, stoppedBy);
    return isSaved ? keepForUser(user, waiting) : showProblem(user, waiting, stoppedBy ?? "No speech was found in that audio");
  }

  const { made, total, problem } = await (job.dub ? saveDub : saveSpoken)(user, waiting, job);
  if (stoppedBy) {
    const rest = job.dub ? SAVED_BELOW : CHANGE_LATER;
    return showProblem(user, waiting, made === 0 ? stoppedBy : describeStop({ piecesDone: made, piecesTotal: total }, stoppedBy, rest));
  }
  if (problem) return showProblem(user, waiting, problem);
  // The user still has to decide about the new voice.
  if (waiting.clone && !waiting.clone.sampleId) return keepForUser(user, waiting);
  return removeJob(user, waiting.id);
};

const trySaving = async (user: User, job: ComputerJob, stoppedBy: AppText | null) => {
  try {
    await endJob(user, job, stoppedBy);
  } catch (error) {
    logger.error("Work of a computer could not be saved", { reason: error instanceof Error ? error.message : "unknown" });
    await showProblem(user, job, error instanceof ProviderError ? error.text : NOT_SAVED);
  }
};

export const stopJob = async (user: User, job: ComputerJob, reason: AppText) => {
  let isMine = false;
  // Saving may take a while, and meanwhile the computer goes on asking.
  await changeQueue(user, (jobs) => {
    isMine = jobs.some((item) => item.id === job.id && isOpen(item) && item.savingAt === null);
    return isMine ? jobs.map((item) => (item.id === job.id ? { ...item, savingAt: Date.now() } : item)) : null;
  });
  if (!isMine) return;
  await trySaving(user, job, reason);
  // The voice or the model may have been deleted there.
  await outdateLists(user);
};

// ---- The answer to a step

// Puts in what an answer brought: more steps, and the voice that the pieces are spoken with.
const applyResult = (job: Job, index: number, next: Step[], voiceId: string | undefined): Job => {
  if (next.length === 0 && !voiceId) return job;
  const nameVoice = <T extends { voice: Job["lines"][number]["voice"] }>(item: T): T => (voiceId ? { ...item, voice: { ...item.voice, id: voiceId } } : item);
  return {
    ...job,
    lines: job.lines.map(nameVoice),
    steps: [...job.steps.slice(0, index + 1), ...next, ...job.steps.slice(index + 1).map((step) => (step.do === "speak" ? nameVoice(step) : step))],
  };
};

const keepClonedVoice = async (user: User, voiceId: string, { name, sampleId }: NonNullable<ComputerJob["clone"]>) => {
  await addClonedVoice(user, { id: voiceId, name });
  // The voice is there, also when this goes wrong. It is in the list of the others then.
  if (sampleId) await saveVoice(user, { provider: "voicestudio", voiceId, name, sampleId }).catch(() => undefined);
};

// The job as it goes on after this step.
const changeJob = async (user: User, waiting: ComputerJob, job: Job, next: Step[], voiceId: string | undefined): Promise<Job> => {
  // The same answer that came a moment earlier may have changed the steps already.
  if (job.steps.length !== waiting.total) return job;
  const done = waiting.done + 1;
  const applied = applyResult(job, waiting.done, next, voiceId);
  const isHeard = applied.reading?.dub && !applied.reading.dub.lines && done === applied.steps.length;
  const changed = isHeard ? await planLines(user, { id: waiting.id, done }, applied) : applied;
  if (changed !== job) await saveJob(user, waiting.id, changed);
  return changed;
};

// An answer may come twice, or after the job was cancelled. Only the step that is next counts.
export const saveStepAnswer = async (user: User, taskId: string, answer: HelperAnswer) => {
  const [, id, number] = taskId.match(STEP_ID) ?? [];
  const index = Number(number);
  const isNext = (item: ComputerJob) => item.id === id && item.done === index && isOpen(item) && item.savingAt === null;
  const waiting = (await readQueue(user)).find(isNext);
  if (!waiting) return;

  try {
    const job = await readJob(user, waiting.id);
    const step = job?.steps[index];
    if (!job || !step) return;
    const result = readAnswer(step, answer);
    if ("problem" in result) return await stopJob(user, waiting, result.problem);

    const { next = [], voiceId, output } = result;
    if (step.do === "speak") await saveSpokenPart(user, waiting.id, index, await atTempo(await toMp3(answer.body), job.tempo));
    if (output !== undefined) await saveOutput(user, waiting.id, index, output);
    if (voiceId && waiting.clone) await keepClonedVoice(user, voiceId, waiting.clone);
    const { steps } = await changeJob(user, waiting, job, next, voiceId);

    const done = index + 1;
    const isDone = done === steps.length;
    const after: ComputerJob = {
      ...waiting,
      done,
      total: steps.length,
      clone: waiting.clone && { ...waiting.clone, voiceId: voiceId ?? waiting.clone.voiceId },
      savingAt: isDone ? Date.now() : null,
    };
    let isMine = false;
    let isCancelled = false;
    await changeQueue(user, (jobs) => {
      isMine = jobs.some(isNext);
      isCancelled = !jobs.some((item) => item.id === waiting.id);
      return isMine ? jobs.map((item) => (isNext(item) ? after : item)) : null;
    });
    if (isCancelled) await removeWorkFiles(user, after);
    if (isMine && isDone) await trySaving(user, after, null);
  } catch (error) {
    logger.error("Work of a computer could not be saved", { reason: error instanceof Error ? error.message : "unknown" });
    await showProblem(user, waiting, error instanceof ProviderError ? error.text : NOT_SAVED);
  }
};
