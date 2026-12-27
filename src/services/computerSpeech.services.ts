import "server-only";
import { randomUUID } from "node:crypto";
import type { AppText } from "@/lib/i18n/text";
import { LANGUAGE_CODES } from "@/lib/languages";
import { logger } from "@/lib/logger";
import { describeProviderError } from "@/lib/providers/providerError";
import { splitText } from "@/lib/tts/splitText";
import { z } from "@/lib/zod";
import type { HelperAnswer, HelperTask, SpeechJob } from "@/types/computer.types";
import type { Connection, SpeechOptions } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { assertRoom } from "./budget.services";
import { checkTools, toMp3 } from "./ffmpeg.services";
import { atTempo, saveSpeech } from "./generations.services";
import { wakeComputer } from "./linkedComputer.services";
import { ProviderError } from "./providers/http";
import { speechRequest } from "./providers/voicestudio";
import type { SpokenLine } from "./speakPieces.services";
import { storage } from "./storage";
import { userKey } from "./userFolder";

// Speech made on a linked computer. It may take many minutes there, so it does not belong to one
// request: the text waits in a queue, the computer fetches it piece by piece, and the finished
// audio appears in the history, also when the page is closed.

const MAX_JOBS = 5;
// Short enough that the sound of a piece fits in what Vercel lets a computer send.
const PIECE_LENGTH = 400;
const TITLE_LENGTH = 120;
// A slow computer may need many minutes for one piece.
const TIMEOUT_SECONDS = 30 * 60;

const lineSchema = z.object({ voice: z.object({ id: z.string(), name: z.string() }), text: z.string() });
const jobSchema = z.object({
  kind: z.enum(["speech", "dialogue"]),
  connectionId: z.string(),
  connectionName: z.string(),
  options: z.object({ modelId: z.string(), language: z.enum(LANGUAGE_CODES), speed: z.number() }),
  tempo: z.number(),
  lines: z.array(lineSchema),
  pieces: z.array(lineSchema),
});
type Job = z.infer<typeof jobSchema>;

// The queue is read every second, so it only holds what the screen shows. The texts are apart.
const queueSchema = z.array(z.object({ id: z.uuid(), text: z.string(), done: z.number(), total: z.number(), problem: z.custom<AppText>().nullable() }));

const queueKey = (user: User) => userKey(user, "speech-queue.json");
const jobKey = (user: User, id: string) => userKey(user, "speech-jobs", `${z.uuid().parse(id)}.json`);
const partKey = (user: User, id: string, index: number) => userKey(user, "speech-parts", `${z.uuid().parse(id)}-${index}.json`);

const toQueue = (saved: unknown): SpeechJob[] => queueSchema.safeParse(saved).data ?? [];
export const readQueue = async (user: User) => toQueue(await storage.readJson(queueKey(user)));

const changeQueue = async (user: User, change: (jobs: SpeechJob[]) => SpeechJob[] | null) =>
  storage.changeJson(queueKey(user), (saved) => change(toQueue(saved)));

const removeFiles = async (user: User, { id, total }: Pick<SpeechJob, "id" | "total">) =>
  storage.remove(jobKey(user, id), ...Array.from({ length: total }, (_, index) => partKey(user, id, index)));

interface QueueInput {
  kind: Job["kind"];
  connection: Connection;
  options: SpeechOptions;
  tempo: number;
  lines: SpokenLine[];
}

export const queueSpeech = async (user: User, { kind, connection, options, tempo, lines }: QueueInput) => {
  await assertRoom(user);
  await checkTools();
  const short = lines.map(({ voice: { id, name }, text }) => ({ voice: { id, name }, text }));
  const pieces = short.flatMap(({ voice, text }) => splitText(text, PIECE_LENGTH).map((piece) => ({ voice, text: piece })));
  const id = randomUUID();
  const job: Job = { kind, connectionId: connection.id, connectionName: connection.name, options, tempo, lines: short, pieces };
  const entry: SpeechJob = { id, text: short.map(({ text }) => text).join(" ").slice(0, TITLE_LENGTH), done: 0, total: pieces.length, problem: null };

  await storage.changeJson(jobKey(user, id), () => job);
  let isFull = false;
  await changeQueue(user, (jobs) => {
    isFull = jobs.filter(({ problem }) => !problem).length >= MAX_JOBS;
    return isFull ? null : [...jobs, entry];
  });
  if (isFull) {
    await removeFiles(user, entry);
    throw new ProviderError({ key: "Your computer already has {count} texts waiting. Wait for one to finish, or cancel one.", values: { count: MAX_JOBS } });
  }
  // Also gives VoiceStudio another chance when it did not start before.
  await wakeComputer(user, "start");
};

export const cancelSpeech = async (user: User, id: string) => {
  const job = (await readQueue(user)).find((item) => item.id === id);
  if (!job) return;
  await changeQueue(user, (jobs) => jobs.filter((item) => item.id !== id));
  await removeFiles(user, job);
};

export const findWaiting = (jobs: SpeechJob[]) => jobs.find(({ problem }) => !problem);

const PIECE_ID = /^([0-9a-f-]{36})_(\d+)$/;
const readJob = async (user: User, id: string) => jobSchema.safeParse(await storage.readJson(jobKey(user, id))).data;

// The next piece, unless the computer is already making it.
export const nextPiece = async (user: User, waiting: SpeechJob, busy: string[]): Promise<HelperTask | null> => {
  const id = `${waiting.id}_${waiting.done}`;
  if (busy.includes(id)) return null;
  const job = await readJob(user, waiting.id);
  const piece = job?.pieces[waiting.done];
  if (!job || !piece) {
    await stopJob(user, waiting, "The audio could not be generated or saved.");
    return null;
  }
  // FLAC loses nothing and is half the size of WAV.
  const request = speechRequest({ ...job.options, text: piece.text, voiceId: piece.voice.id }, "flac");
  return { id, method: "POST", path: request.path, type: "application/json", body: Buffer.from(JSON.stringify(request.body)).toString("base64"), timeoutSeconds: TIMEOUT_SECONDS };
};

const readParts = async (user: User, id: string, count: number) => {
  const parts: Buffer[] = [];
  // One by one, because together they may be more than the database sends at once.
  for (let index = 0; index < count; index += 1) parts.push(Buffer.from(z.string().parse(await storage.readJson(partKey(user, id, index))), "base64"));
  return parts;
};

// Saves the pieces that are finished as one audio.
const saveParts = async (user: User, { id, done, total }: SpeechJob) => {
  const job = await readJob(user, id);
  if (!job || done === 0) return;
  await saveSpeech(user, { ...job, modelId: job.options.modelId, lines: done === total ? job.lines : job.pieces.slice(0, done), audio: await readParts(user, id, done) });
};

export const stopJob = async (user: User, job: SpeechJob, reason: AppText) => {
  await saveParts(user, job);
  const problem: AppText =
    job.done === 0 ? reason : { key: "Stopped after part {done} of {total}: {reason} The finished part is saved below.", values: { done: job.done, total: job.total, reason: { text: reason } } };
  await changeQueue(user, (jobs) => jobs.map((item) => (item.id === job.id ? { ...item, problem } : item)));
  await removeFiles(user, job);
};

const describeFailure = ({ status, problem, body }: HelperAnswer): AppText => {
  if (problem === "timeout") return { key: "{api} took too long to answer.", values: { api: "VoiceStudio" } };
  if (problem === "too-large") return "One part of the audio was too big to send. Use shorter sentences.";
  if (!status) return "VoiceStudio stopped while it was speaking. Its model may be too big for this computer.";
  let details: unknown = null;
  try {
    details = JSON.parse(body.toString("utf8"));
  } catch {
    // Not every error comes with an explanation.
  }
  return describeProviderError("VoiceStudio", status, details, true);
};

export const isPieceId = (id: string) => PIECE_ID.test(id);

// An answer may come twice, or after the text was cancelled. Only the piece that is next counts.
export const savePieceAnswer = async (user: User, taskId: string, answer: HelperAnswer) => {
  const [, id, number] = taskId.match(PIECE_ID) ?? [];
  const index = Number(number);
  const isNext = (item: SpeechJob) => item.id === id && item.done === index && !item.problem;
  const waiting = (await readQueue(user)).find(isNext);
  if (!waiting) return;

  try {
    if (answer.status !== 200) return await stopJob(user, waiting, describeFailure(answer));
    const job = await readJob(user, waiting.id);
    if (!job) return;
    const mp3 = await atTempo(await toMp3(answer.body), job.tempo);
    await storage.changeJson(partKey(user, waiting.id, index), () => mp3.toString("base64"));
    let isMine = false;
    await changeQueue(user, (jobs) => {
      isMine = jobs.some(isNext);
      return isMine ? jobs.map((item) => (isNext(item) ? { ...item, done: index + 1 } : item)) : null;
    });
    // Cancelled in the meantime.
    if (!isMine) await storage.remove(partKey(user, waiting.id, index));
    if (!isMine || index + 1 < waiting.total) return;

    await saveParts(user, { ...waiting, done: waiting.total });
    await changeQueue(user, (jobs) => jobs.filter((item) => item.id !== waiting.id));
    await removeFiles(user, waiting);
  } catch (error) {
    logger.error("Speech from a computer could not be saved", { reason: error instanceof Error ? error.message : "unknown" });
    const problem: AppText = error instanceof ProviderError ? error.text : "The audio could not be generated or saved.";
    await changeQueue(user, (jobs) => jobs.map((item) => (item.id === waiting.id ? { ...item, problem } : item)));
    await removeFiles(user, waiting);
  }
};
