import "server-only";
import { randomUUID } from "node:crypto";
import { toDubLines } from "@/lib/dub/toDubLines";
import { describeStop } from "@/lib/describeStop";
import type { AppText } from "@/lib/i18n/text";
import { LANGUAGE_CODES, type LanguageCode } from "@/lib/languages";
import { MAX_DUB_SECONDS, MAX_LISTENING_SECONDS, SPEED } from "@/lib/limits";
import { z } from "@/lib/zod";
import type { ComputerJob } from "@/types/computer.types";
import type { Connection, DubDraft, DubLine, HeardText, Recorded, RecordedLines, TimedText, TimedTranscript } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { addJob, dubLinesSchema, isTooOld, readOutput, readQueue, readResult, saveResult, saveSound, toJob, type Job } from "./computerQueue.services";
import { transcriptSchema, type Step } from "./computerSteps.services";
import { getConnection } from "./connections.services";
import { assertShorter, LINES_PER_TRANSLATION, toLines, translateDraft, withTranslations } from "./dubbing.services";
import { cutRecording } from "./ffmpeg.services";
import { ProviderError } from "./providers/http";
import { toTimed } from "./providers/openaiTranscript";
import { keepUpload, UPLOAD_GONE } from "./uploads.services";

// What is said in a recording, written down by a linked computer: as a text, or as the lines for
// a dub.

// Shorter parts show sooner how far it is, and less is lost when one fails.
const PART_SECONDS = { least: 80, most: 120 };

interface ReadingInput {
  connection: Connection;
  recording: File;
  language: LanguageCode;
  maxSeconds: number;
  // Null when only the text is wanted.
  dub: { to: LanguageCode; translatorId: string | null } | null;
}

const queueReading = async (user: User, { connection, recording, language, maxSeconds, dub }: ReadingInput) => {
  const source = Buffer.from(await recording.arrayBuffer());
  await assertShorter(source, maxSeconds);
  const parts = await cutRecording(source, PART_SECONDS);
  const recordingId = dub ? await keepUpload(user, recording) : null;

  const id = randomUUID();
  // One by one, because together they may be more than the database takes at once.
  for (const [index, { audio }] of parts.entries()) await saveSound(user, id, index, audio);
  const steps: Step[] = parts.map((_, part) => ({ do: "listen", isLastTry: false, part, isTimed: dub !== null }));
  const reading: Job["reading"] = { parts: parts.map(({ start, seconds }) => ({ start, seconds })), dub: dub && { from: language, ...dub, lines: null } };
  const options = { modelId: "", language, speed: SPEED.normal };
  const languages = dub && { from: language, to: dub.to };
  await addJob(user, { id, makes: dub ? "lines" : "text", text: recording.name, recordingId, languages }, toJob({ connection, options, tempo: 1 }, { steps, reading }));
};

export const queueText = async (user: User, input: Pick<ReadingInput, "connection" | "recording" | "language">) =>
  queueReading(user, { ...input, maxSeconds: MAX_LISTENING_SECONDS, dub: null });

interface LinesInput extends Pick<ReadingInput, "connection" | "recording"> {
  from: LanguageCode;
  to: LanguageCode;
  translatorId: string | null;
}

export const queueLines = async (user: User, { from, to, translatorId, ...input }: LinesInput) =>
  queueReading(user, { ...input, language: from, maxSeconds: MAX_DUB_SECONDS, dub: { to, translatorId } });

// ---- Putting the answers together

type Reading = NonNullable<Job["reading"]>;

// The parts that are written down so far.
const readHeard = async (user: User, { id, done }: Pick<ComputerJob, "id" | "done">, { steps, reading }: Job) => {
  const heard: (Reading["parts"][number] & { transcript: z.output<typeof transcriptSchema> })[] = [];
  for (const [index, step] of steps.slice(0, done).entries()) {
    const place = step.do === "listen" && step.part !== null ? reading?.parts[step.part] : undefined;
    // Empty when a speech-to-text model was missing. The same part comes again later then.
    const transcript = place && transcriptSchema.safeParse(await readOutput(user, id, index)).data;
    if (transcript) heard.push({ ...place, transcript });
  }
  return heard;
};

const joinTranscripts = (heard: Awaited<ReturnType<typeof readHeard>>): TimedTranscript => {
  const parts = heard.map(({ start, seconds, transcript }) => {
    const { text } = transcript;
    // A model that does not say when: the lines are spread over the part.
    const { turns, words } = toTimed(transcript) ?? { turns: text.trim() ? [{ text, start: 0, end: seconds, speaker: "" }] : [], words: [] };
    const move = (item: TimedText): TimedText => ({ ...item, start: item.start + start, end: item.end + start });
    return { turns: turns.map(move), words: words.map(move) };
  });
  return { turns: parts.flatMap(({ turns }) => turns), words: parts.flatMap(({ words }) => words) };
};

// Once everything is heard the lines are known, and the computer can translate them too.
export const planLines = async (user: User, waiting: Pick<ComputerJob, "id" | "done">, job: Job): Promise<Job> => {
  if (!job.reading?.dub) return job;
  const { from, to, translatorId } = job.reading.dub;
  const lines = toLines(joinTranscripts(await readHeard(user, waiting, job)));
  const steps: Step[] = [];
  if (translatorId === job.connectionId && from !== to) {
    for (let start = 0; start < lines.length; start += LINES_PER_TRANSLATION) {
      const texts = lines.slice(start, start + LINES_PER_TRANSLATION).map(({ text }) => text);
      steps.push({ do: "translate", isLastTry: false, from, to, texts });
    }
  }
  return { ...job, reading: { ...job.reading, dub: { ...job.reading.dub, lines } }, steps: [...job.steps, ...steps] };
};

const readTranslated = async (user: User, { id, done }: ComputerJob, { steps }: Job) => {
  const translations: string[] = [];
  for (const [index, step] of steps.slice(0, done).entries()) {
    const texts = step.do === "translate" ? z.array(z.string()).safeParse(await readOutput(user, id, index)).data : undefined;
    if (texts) translations.push(...texts);
  }
  return translations;
};

const describeRest = (heard: unknown[], { parts }: Reading, reason: AppText): AppText =>
  describeStop({ piecesDone: heard.length, piecesTotal: parts.length }, reason, "What was heard until then is here.");

const saveText = async (user: User, waiting: ComputerJob, job: Job, reading: Reading, stoppedBy: AppText | null) => {
  const heard = await readHeard(user, waiting, job);
  const text = heard
    .map(({ transcript }) => transcript.text.trim())
    .filter(Boolean)
    .join(" ");
  if (!text) return false;
  await saveResult(user, waiting.id, { text, problem: stoppedBy && describeRest(heard, reading, stoppedBy) });
  return true;
};

const saveDraft = async (user: User, waiting: ComputerJob, job: Job, reading: Reading, stoppedBy: AppText | null) => {
  const { from, to, translatorId, lines: planned } = reading.dub!;
  const save = async (draft: { lines: DubLine[]; translationProblem: AppText | null; readingProblem?: AppText }) =>
    saveResult(user, waiting.id, { from, to, translatorId, readingProblem: null, ...draft });

  if (!planned) {
    const heard = await readHeard(user, waiting, job);
    const transcript = joinTranscripts(heard);
    if (!stoppedBy || toDubLines(transcript).length === 0) return false;
    await save({ lines: toLines(transcript), translationProblem: null, readingProblem: describeRest(heard, reading, stoppedBy) });
    return true;
  }
  if (translatorId === job.connectionId && from !== to) {
    await save({ lines: withTranslations(planned, await readTranslated(user, waiting, job)), translationProblem: stoppedBy });
    return true;
  }
  const translator = translatorId && from !== to ? await getConnection(user, translatorId).catch(() => null) : null;
  await save(await translateDraft(planned, { translator, from, to }));
  return true;
};

// False when there is nothing to save. `stoppedBy` is null when everything was done.
export const saveReading = async (user: User, waiting: ComputerJob, job: Job, reading: Reading, stoppedBy: AppText | null) =>
  reading.dub ? saveDraft(user, waiting, job, reading, stoppedBy) : saveText(user, waiting, job, reading, stoppedBy);

// ---- Looking at them

const problemSchema = z.custom<AppText>().nullable();
const textSchema = z.object({ text: z.string(), problem: problemSchema });
const draftSchema = z.object({
  from: z.enum(LANGUAGE_CODES),
  to: z.enum(LANGUAGE_CODES),
  translatorId: z.string().nullable(),
  lines: dubLinesSchema,
  translationProblem: problemSchema,
  readingProblem: problemSchema,
});

const toRecorded = ({ id, text, sentAt, at }: ComputerJob): Recorded => ({ id, name: text, sentAt: new Date(sentAt ?? at).toISOString() });
const isReady = ({ isFinished, makes }: ComputerJob, wanted: ComputerJob["makes"]) => isFinished && makes === wanted;

// The newest one first, here and below.
export const listHeardTexts = async (user: User): Promise<HeardText[]> => {
  const jobs = (await readQueue(user)).filter((job) => isReady(job, "text")).reverse();
  const results = await Promise.all(jobs.map(async (job) => ({ ...toRecorded(job), ...textSchema.safeParse(await readResult(user, job.id)).data })));
  return results.filter((result): result is HeardText => result.text !== undefined);
};

// Those whose recording is still there.
export const listDrafts = async (user: User): Promise<RecordedLines[]> =>
  (await readQueue(user))
    .filter((job) => isReady(job, "lines") && !isTooOld(job))
    .map((job) => ({ ...toRecorded(job), languages: job.languages }))
    .reverse();

// What the user corrected in one of them.
export const correctText = async (user: User, id: string, text: string) => {
  if (!(await readQueue(user)).some((job) => job.id === id && isReady(job, "text"))) throw new ProviderError("This text was deleted.");
  await saveResult(user, id, { ...textSchema.parse(await readResult(user, id)), text });
};

const findDraft = async (user: User, id: string) => {
  const job = (await readQueue(user)).find((item) => item.id === id && isReady(item, "lines"));
  if (!job?.recordingId || isTooOld(job)) throw new ProviderError(UPLOAD_GONE);
  return { name: job.text, recordingId: job.recordingId };
};

export const readDraft = async (user: User, id: string): Promise<DubDraft> => {
  const { name } = await findDraft(user, id);
  return { recording: { draftId: id, name }, ...draftSchema.parse(await readResult(user, id)) };
};

export const correctLines = async (user: User, id: string, corrected: Omit<DubLine, "start" | "end">[]) => {
  await findDraft(user, id);
  const draft = draftSchema.parse(await readResult(user, id));
  await saveResult(user, id, { ...draft, lines: draft.lines.map((line, index) => ({ ...line, ...corrected[index] })) });
};

// How to open the recording that the lines belong to.
export const findDraftRecording = async (user: User, id: string) => (await findDraft(user, id)).recordingId;
