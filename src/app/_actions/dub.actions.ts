"use server";

import { refresh } from "next/cache";
import type { TextKey } from "@/lib/i18n/text";
import { LANGUAGE_CODES } from "@/lib/languages";
import { MAX_DUB_LINES, MAX_VIDEO_BYTES, PIECE_LENGTH } from "@/lib/limits";
import { describeResult, runAction, runFormAction } from "@/lib/runAction";
import { uploadedFile } from "@/lib/uploadedFile";
import { z } from "@/lib/zod";
import { getConnection } from "@/services/connections.services";
import { makeDub, readLines, translateLines, type ReadLinesResult } from "@/services/dubbing.services";
import { loadSpeechSetup, speechSetupSchema, voiceIdSchema } from "@/services/speechSetup.services";
import type { ActionResult } from "@/types/tts.types";

const recording = uploadedFile(MAX_VIDEO_BYTES);

const readSchema = z.object({
  recording,
  from: z.enum(LANGUAGE_CODES),
  to: z.enum(LANGUAGE_CODES),
  transcriberId: z.uuid("Choose an API for the speech to text." satisfies TextKey),
  // Left out when the user writes the translation.
  translatorId: z.uuid().optional(),
});

export const readLinesAction = async (form: FormData): Promise<ActionResult<ReadLinesResult>> =>
  runFormAction(readSchema, form, "The recording could not be read.", async ({ transcriberId, translatorId, ...input }, user) => {
    const transcriber = await getConnection(user, transcriberId);
    const translator = translatorId ? await getConnection(user, translatorId) : null;
    const data = await readLines({ ...input, transcriber, translator });
    return { status: "success", message: "Lines ready to check", data };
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
    const data = await translateLines({ ...input, translator: await getConnection(user, translatorId) });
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
  recording,
  keepsOriginal: z.literal("on").optional(),
  lines: z.preprocess(parseJson, linesSchema),
});

export const makeDubAction = async (form: FormData): Promise<ActionResult<string>> =>
  runFormAction(dubSchema, form, "The dub could not be made or saved.", async ({ recording: file, keepsOriginal, lines, ...setup }, user) => {
    const { connection, options, voices } = await loadSpeechSetup(user, setup, lines.map((line) => line.voiceId));
    const result = await makeDub(user, {
      recording: file,
      keepsOriginal: keepsOriginal === "on",
      connection,
      options,
      lines: lines.map((line, index) => ({ ...line, voice: voices[index]! })),
    });
    refresh();
    return { ...describeResult(result, "Dub ready"), data: result.id };
  });
