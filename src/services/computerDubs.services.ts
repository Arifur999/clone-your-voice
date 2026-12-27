import "server-only";
import { randomUUID } from "node:crypto";
import type { AppText } from "@/lib/i18n/text";
import { joinMp3 } from "@/lib/tts/joinMp3";
import type { ComputerJob } from "@/types/computer.types";
import type { User } from "@/types/user.types";
import type { DubLine, Voice } from "@/types/tts.types";
import { assertRoom } from "./budget.services";
import { addJob, readSpokenPart, RECORDING_TOO_OLD, toJob, toSpeakSteps, type Job, type JobSetup, type SavedWork } from "./computerQueue.services";
import { saveSpokenDub } from "./dubbing.services";
import { getSeconds } from "./ffmpeg.services";
import { ProviderError } from "./providers/http";
import { keepUpload, openUpload } from "./uploads.services";

// A dub whose lines a linked computer speaks. The app puts them into the recording afterwards.

interface DubInput extends JobSetup {
  recording: File;
  lines: (Pick<DubLine, "start" | "translation"> & { voice: Voice })[];
  keepsOriginal: boolean;
}

export const queueDub = async (user: User, { recording, lines: wanted, keepsOriginal, ...setup }: DubInput) => {
  await assertRoom(user);
  // Read before anything is spoken, so a broken file costs no time.
  await getSeconds(Buffer.from(await recording.arrayBuffer()));
  const lines = wanted.map(({ translation, voice: { id, name } }) => ({ voice: { id, name }, text: translation }));
  const dub: Job["dub"] = { keepsOriginal, lines: wanted.map(({ start }, index) => ({ start, pieces: toSpeakSteps(lines.slice(index, index + 1)).length })) };
  await addJob(
    user,
    { id: randomUUID(), makes: "dub", text: lines.map(({ text }) => text).join(" "), recordingId: await keepUpload(user, recording) },
    toJob(setup, { lines, steps: toSpeakSteps(lines), dub }),
  );
};

// Only the lines that are spoken to their end.
const readSpokenLines = async (user: User, { id, done }: ComputerJob, { lines, dub }: Job) => {
  const spoken: { start: number; text: string; voice: Job["lines"][number]["voice"]; audio: Buffer }[] = [];
  let first = 0;
  for (const [index, { start, pieces }] of (dub?.lines ?? []).entries()) {
    const line = lines[index];
    if (!line || first + pieces > done) break;
    const audio: Buffer[] = [];
    for (let piece = 0; piece < pieces; piece += 1) audio.push(await readSpokenPart(user, id, first + piece));
    spoken.push({ start, ...line, audio: joinMp3(audio).mp3 });
    first += pieces;
  }
  return spoken;
};

// Null when it was deleted in the meantime.
const readSource = async (user: User, recordingId: string | null) => {
  if (!recordingId) return null;
  try {
    return Buffer.from(await (await openUpload(user, recordingId)).arrayBuffer());
  } catch (error) {
    if (error instanceof ProviderError) return null;
    throw error;
  }
};

const ONLY_SOUND: AppText = { key: "Only the sound could be made. {reason}", values: { reason: { text: RECORDING_TOO_OLD } } };

export const saveDub = async (user: User, waiting: ComputerJob, job: Job): Promise<SavedWork> => {
  const lines = await readSpokenLines(user, waiting, job);
  const total = job.lines.length;
  if (lines.length === 0) return { made: 0, total, problem: null };

  const source = await readSource(user, waiting.recordingId);
  const { videoProblem } = await saveSpokenDub(user, {
    source,
    seconds: source ? await getSeconds(source) : 0,
    lines,
    connection: { id: job.connectionId, name: job.connectionName },
    modelId: job.options.modelId,
    keepsOriginal: job.dub?.keepsOriginal ?? false,
  });
  return { made: lines.length, total, problem: source ? videoProblem : ONLY_SOUND };
};
