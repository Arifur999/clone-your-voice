"use server";

import { refresh } from "next/cache";
import type { TextKey } from "@/lib/i18n/text";
import { LANGUAGE_CODES } from "@/lib/languages";
import { MAX_DUB_LINES, MAX_TEXT_LENGTH, MAX_VIDEO_BYTES, PIECE_LENGTH } from "@/lib/limits";
import { describeResult, runAction, runFormAction } from "@/lib/runAction";
import { uploadedFile } from "@/lib/uploadedFile";
import { z } from "@/lib/zod";
import { queueDub } from "@/services/computerDubs.services";
import { correctLines, findDraftRecording, queueLines, readDraft } from "@/services/computerReadings.services";
import { getSpeaker, turnOnStudio } from "@/services/computerStudio.services";
import { makeDub, readLines, translateLines, type ReadLinesResult } from "@/services/dubbing.services";
import { loadSpeechSetup, speechSetupSchema, voiceIdSchema } from "@/services/speechSetup.services";
import { openUpload } from "@/services/uploads.services";
import type { ActionResult, DubDraft } from "@/types/tts.types";
import type { User } from "@/types/user.types";

const recording = uploadedFile(MAX_VIDEO_BYTES);

const readSchema = z.object({
  recording,
  from: z.enum(LANGUAGE_CODES),
  to: z.enum(LANGUAGE_CODES),
  transcriberId: z.uuid("Choose an API for the speech to text." satisfies TextKey),
  // Left out when the user writes the translation.
  translatorId: z.uuid().optional(),
});

const openTranslator = async (user: User, id: string) => {
  const translator = await getSpeaker(user, id);
  if (translator.relay) await turnOnStudio(user);
  return translator;
};

export const readLinesAction = async (form: FormData): Promise<ActionResult<ReadLinesResult>> =>
  runFormAction(readSchema, form, "The recording could not be read.", async ({ transcriberId, translatorId, ...input }, user) => {
    const transcriber = await getSpeaker(user, transcriberId);
    if (transcriber.relay) {
      await queueLines(user, { ...input, connection: transcriber, translatorId: translatorId ?? null });
      refresh();
      return { status: "success", message: "Sent to your computer. The lines appear here when they are ready." };
    }
    const translator = translatorId ? await openTranslator(user, translatorId) : null;
    const data = await readLines({ ...input, transcriber, translator });
    return { status: "success", message: "Lines ready to check", data };
  });

export const readDraftAction = async (id: string): Promise<ActionResult<DubDraft>> =>
  runAction(z.uuid(), id, "The lines could not be opened.", async (draftId, user) => ({
    status: "success",
    message: "Lines ready to check",
    data: await readDraft(user, draftId),
  }));

// A line may be too long to speak for a while, until the user has shortened it.
const correctedText = z.string().max(MAX_TEXT_LENGTH);
const correctedSchema = z.object({
  id: z.uuid(),
  lines: z.array(z.object({ speaker: z.number().int().min(1), text: correctedText, translation: correctedText, translatedText: correctedText.nullable() })).max(MAX_DUB_LINES),
});

export const correctLinesAction = async (values: unknown): Promise<ActionResult> =>
  runAction(correctedSchema, values, "The lines could not be saved.", async ({ id, lines }, user) => {
    await correctLines(user, id, lines);
    return { status: "success", message: "Saved" };
  });

const lineTextSchema = z.string().trim().max(PIECE_LENGTH, "Keep every line under {maximum} characters." satisfies TextKey);

const translateSchema = z.object({
  translatorId: z.uuid(),
  from: z.enum(LANGUAGE_CODES),
  to: z.enum(LANGUAGE_CODES),
  texts: z.array(lineTextSchema.min(1)).min(1).max(MAX_DUB_LINES),
});

// One translation for each text, in the same order.
export const translateLinesAction = async (values: unknown): Promise<ActionResult<string[]>> =>
  runAction(translateSchema, values, "The lines could not be translated.", async ({ translatorId, ...input }, user) => {
    const data = await translateLines({ ...input, translator: await openTranslator(user, translatorId) });
    return { status: "success", message: "Translation ready", data };
  });

const linesSchema = z
  .array(z.object({ start: z.number().min(0), translation: lineTextSchema, voiceId: voiceIdSchema }))
  .max(MAX_DUB_LINES)
  // An emptied line stays silent.
  .transform((lines) => lines.filter((line) => line.translation))
  .refine((lines) => lines.length > 0, "Write a translation first." satisfies TextKey);

// A FormData only holds text and files, so the lines arrive as JSON.
const parseJson = (value: unknown): unknown => {
  try {
    return JSON.parse(String(value));
  } catch {
    return null;
  }
};

const dubSchema = speechSetupSchema.extend({
  // The recording itself, or the one that a linked computer has read.
  recording: recording.optional(),
  draftId: z.uuid().optional(),
  keepsOriginal: z.literal("on").optional(),
  lines: z.preprocess(parseJson, linesSchema),
});

export const makeDubAction = async (form: FormData): Promise<ActionResult<string>> =>
  runFormAction(dubSchema, form, "The dub could not be made or saved.", async ({ recording: file, draftId, keepsOriginal, lines, ...setup }, user) => {
    const { connection, options, tempo, voices } = await loadSpeechSetup(user, setup, lines.map((line) => line.voiceId));
    const source = draftId ? await openUpload(user, await findDraftRecording(user, draftId)) : file;
    if (!source) return { status: "error", message: "Add a file first." };
    const dub = { recording: source, keepsOriginal: keepsOriginal === "on", connection, options, lines: lines.map((line, index) => ({ ...line, voice: voices[index]! })) };
    if (connection.relay) {
      await queueDub(user, { ...dub, tempo });
      refresh();
      return { status: "success", message: "Sent to your computer. The dub appears below when it is ready." };
    }
    const result = await makeDub(user, dub);
    refresh();
    return { ...describeResult(result, "Dub ready"), data: result.id };
  });
