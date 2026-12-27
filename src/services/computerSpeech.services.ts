import "server-only";
import { randomUUID } from "node:crypto";
import type { VersionPiece } from "@/lib/tts/version";
import type { ComputerJob } from "@/types/computer.types";
import type { EditableAudio } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { assertRoom } from "./budget.services";
import { addJob, changeQueue, readSpokenPart, saveSound, toJob, toSpeakSteps, type Job, type JobSetup, type SavedWork } from "./computerQueue.services";
import { FIRST_CLONE_STEP } from "./computerSteps.services";
import { checkTools } from "./ffmpeg.services";
import { saveSpeech, type SpeechSource } from "./generations.services";
import { toSample } from "./providers/voicestudio";
import type { SpokenLine } from "./speakPieces.services";
import { saveVersion } from "./versions.services";

// Speech and new voices made on a linked computer.

export const queueSpeech = async (user: User, { kind, lines: spoken, ...setup }: JobSetup & { kind: Job["kind"]; lines: SpokenLine[] }) => {
  await assertRoom(user);
  await checkTools();
  const lines = spoken.map(({ voice: { id, name }, text }) => ({ voice: { id, name }, text }));
  const text = lines.map((line) => line.text).join(" ");
  await addJob(user, { id: randomUUID(), makes: "audio", text }, toJob(setup, { kind, lines, steps: toSpeakSteps(lines) }));
};

interface QueuedVersion extends JobSetup {
  audio: Pick<EditableAudio, "id" | "kind">;
  // Already short enough.
  pieces: VersionPiece[];
}

export const queueVersion = async (user: User, { audio, pieces, ...setup }: QueuedVersion) => {
  await assertRoom(user);
  await checkTools();
  const lines = pieces.filter(({ old }) => old === null).map(({ voice: { id, name }, text }) => ({ voice: { id, name }, text }));
  const steps = lines.map((line) => ({ do: "speak" as const, ...line }));
  const text = lines.map((line) => line.text).join(" ");
  await addJob(user, { id: randomUUID(), makes: "audio", text }, toJob(setup, { kind: audio.kind, lines, steps, version: { audioId: audio.id, pieces } }));
};

interface CloneInput extends JobSetup {
  name: string;
  clip: File;
  // Of a sample that the user keeps.
  sampleId: string | null;
  // Spoken in the new voice. May be empty.
  text: string;
}

export const queueClone = async (user: User, { name, clip, sampleId, text, ...setup }: CloneInput) => {
  await assertRoom(user);
  await checkTools();
  const id = randomUUID();
  await saveSound(user, id, null, await toSample(clip));
  // The computer gives the voice its id.
  const lines = text ? [{ voice: { id: "", name }, text }] : [];
  await addJob(user, { id, makes: "audio", text: name, clone: { name, voiceId: null, sampleId } }, toJob(setup, { lines, steps: [FIRST_CLONE_STEP, ...toSpeakSteps(lines)] }));
};

// Once a new voice is saved or deleted, the clone page does not have to show it again.
export const forgetNewVoice = async (user: User, voiceId: string) =>
  changeQueue(user, (jobs) => {
    const others = jobs.filter(({ isFinished, clone }) => !(isFinished && clone?.voiceId === voiceId));
    return others.length < jobs.length ? others : null;
  });

// Saves the pieces that are spoken as one audio.
export const saveSpoken = async (user: User, { id, done }: ComputerJob, job: Job): Promise<SavedWork> => {
  const pieces = job.steps.flatMap((step, index) => (step.do === "speak" ? [{ voice: step.voice, text: step.text, index }] : []));
  const spoken = pieces.filter(({ index }) => index < done);
  if (spoken.length > 0) {
    const audio: Buffer[] = [];
    // One by one, because together they may be more than the database sends at once.
    for (const { index } of spoken) audio.push(await readSpokenPart(user, id, index));
    const { kind, connectionId, connectionName, options, tempo, version } = job;
    const source: SpeechSource = { kind, connection: { id: connectionId, name: connectionName }, options, tempo };
    if (version) await saveVersion(user, source, version.audioId, version.pieces, audio);
    else await saveSpeech(user, { ...source, parts: pieces.map(({ voice, text }, index) => ({ voice, text, audio: audio[index] ?? null })), written: job.lines });
  }
  return { made: spoken.length, total: pieces.length, problem: null };
};
