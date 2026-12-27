"use server";

import { refresh } from "next/cache";
import { CHANGE_LATER, PRESS_AGAIN } from "@/lib/describeStop";
import type { TextKey } from "@/lib/i18n/text";
import { MAX_DIALOGUE_LINES, MAX_PARTS, MAX_TEXT_LENGTH, PIECE_LENGTH } from "@/lib/limits";
import { PROVIDERS } from "@/lib/providers/catalog";
import { describeResult, runAction } from "@/lib/runAction";
import { isUnchanged, planVersion } from "@/lib/tts/version";
import { z } from "@/lib/zod";
import { COMPUTER_PIECE_LENGTH } from "@/services/computerQueue.services";
import { queueSpeech, queueVersion } from "@/services/computerSpeech.services";
import { deleteGeneration, generateAudio, readEditable } from "@/services/generations.services";
import { ProviderError } from "@/services/providers";
import { loadSpeechSetup, speechSetupSchema, voiceIdSchema } from "@/services/speechSetup.services";
import { cutVersion, makeVersion } from "@/services/versions.services";
import type { ActionResult } from "@/types/tts.types";

const lineSchema = z.object({ voiceId: voiceIdSchema, text: z.string().trim().min(1, "Write some text first." satisfies TextKey) });
const isShortEnough = (lines: { text: string }[]) => lines.reduce((total, { text }) => total + text.length, 0) <= MAX_TEXT_LENGTH;
const tooLong = { error: "Keep the text under {maximum} characters." satisfies TextKey, params: { maximum: MAX_TEXT_LENGTH } };

const speechSchema = speechSetupSchema.extend({
  kind: z.enum(["speech", "dialogue"]),
  lines: z.array(lineSchema).min(1).max(MAX_DIALOGUE_LINES).refine(isShortEnough, tooLong),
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
    return { ...describeResult(result, "Audio ready", CHANGE_LATER), data: result.id };
  });

const versionSchema = speechSetupSchema.extend({
  id: z.uuid(),
  parts: z
    .array(lineSchema.extend({ old: z.number().int().min(0).nullable(), isAgain: z.boolean() }))
    .min(1)
    .max(MAX_PARTS)
    .refine(isShortEnough, tooLong),
});

// Makes audio again with some parts changed. The parts that stay cost nothing.
export const makeVersionAction = async (values: unknown): Promise<ActionResult<string>> =>
  runAction(versionSchema, values, "The audio could not be generated or saved.", async ({ id, parts, ...setup }, user) => {
    const audio = await readEditable(user, id);
    if (!audio) throw new ProviderError("This audio is no longer there. Go back and choose another.");
    // The voice of a part that stays may be deleted by now.
    const changed = parts.filter((part) => !isUnchanged(audio, setup, part));
    if (changed.length === 0) {
      const data = await cutVersion(user, audio, setup, planVersion(audio, setup, parts, [], PIECE_LENGTH));
      refresh();
      return { status: "success", message: "New version ready", data };
    }
    const { connection, voices, ...speech } = await loadSpeechSetup(user, setup, changed.map(({ voiceId }) => voiceId));
    const pieceLength = connection.relay ? COMPUTER_PIECE_LENGTH : (PROVIDERS[connection.provider].pieceLength ?? PIECE_LENGTH);
    const input = { audio, connection, ...speech, pieces: planVersion(audio, setup, parts, voices, pieceLength) };

    if (connection.relay) {
      await queueVersion(user, input);
      refresh();
      return { status: "success", message: "Sent to your computer. The audio appears below when it is ready." };
    }
    const result = await makeVersion(user, input);
    refresh();
    return { ...describeResult(result, "New version ready", PRESS_AGAIN), data: result.id };
  });

export const deleteGenerationAction = async (id: string): Promise<ActionResult> =>
  runAction(z.uuid(), id, "The audio could not be deleted.", async (generationId, user) => {
    await deleteGeneration(user, generationId);
    refresh();
    return { status: "success", message: "Audio deleted" };
  });
