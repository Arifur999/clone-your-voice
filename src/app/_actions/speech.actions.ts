"use server";

import { refresh } from "next/cache";
import type { TextKey } from "@/lib/i18n/text";
import { MAX_DIALOGUE_LINES, MAX_TEXT_LENGTH } from "@/lib/limits";
import { describeResult, runAction } from "@/lib/runAction";
import { z } from "@/lib/zod";
import { queueSpeech } from "@/services/computerSpeech.services";
import { deleteGeneration, generateAudio } from "@/services/generations.services";
import { loadSpeechSetup, speechSetupSchema, voiceIdSchema } from "@/services/speechSetup.services";
import type { ActionResult } from "@/types/tts.types";

const speechSchema = speechSetupSchema.extend({
  kind: z.enum(["speech", "dialogue"]),
  lines: z
    .array(z.object({ voiceId: voiceIdSchema, text: z.string().trim().min(1, "Write some text first." satisfies TextKey) }))
    .min(1)
    .max(MAX_DIALOGUE_LINES)
    .refine(
      (lines) => lines.reduce((total, { text }) => total + text.length, 0) <= MAX_TEXT_LENGTH,
      { error: "Keep the text under {maximum} characters." satisfies TextKey, params: { maximum: MAX_TEXT_LENGTH } },
    ),
});

// Answers with the id of the saved audio, except when a linked computer still has to make it.
export const generateAudioAction = async (values: unknown): Promise<ActionResult<string>> =>
  runAction(speechSchema, values, "The audio could not be generated or saved.", async ({ kind, lines, ...setup }, user) => {
    const { connection, options, tempo, voices } = await loadSpeechSetup(user, setup, lines.map((line) => line.voiceId));
    const input = { kind, connection, options, tempo, lines: lines.map(({ text }, index) => ({ text, voice: voices[index]! })) };
    if (connection.relay) {
      await queueSpeech(user, input);
      refresh();
      return { status: "success", message: "Sent to your computer. The audio appears below when it is ready." };
    }
    const result = await generateAudio(user, input);
    refresh();
    return { ...describeResult(result, "Audio ready"), data: result.id };
  });

export const deleteGenerationAction = async (id: string): Promise<ActionResult> =>
  runAction(z.uuid(), id, "The audio could not be deleted.", async (generationId, user) => {
    await deleteGeneration(user, generationId);
    refresh();
    return { status: "success", message: "Audio deleted" };
  });
