"use server";

import { refresh } from "next/cache";
import type { TextKey } from "@/lib/i18n/text";
import { MAX_SOUND_PROMPT, SOUND_SECONDS } from "@/lib/limits";
import { runAction, runFormAction } from "@/lib/runAction";
import { uploadedFile } from "@/lib/uploadedFile";
import { z } from "@/lib/zod";
import { getConnection } from "@/services/connections.services";
import { loadSpeechSetup, speechSetupSchema, voiceIdSchema } from "@/services/speechSetup.services";
import { changeVoice, makeSound } from "@/services/tools.services";
import type { ActionResult } from "@/types/tts.types";

const toolSchema = z.object({ toolId: z.uuid("Choose an API first." satisfies TextKey), toolModelId: z.string().min(1, "Choose a model first." satisfies TextKey) });

const changeSchema = speechSetupSchema
  .omit({ language: true, speed: true })
  .extend({ ...toolSchema.shape, voiceId: voiceIdSchema, recording: uploadedFile() });

export const changeVoiceAction = async (form: FormData): Promise<ActionResult<string>> =>
  runFormAction(changeSchema, form, "The voice could not be changed.", async ({ toolId, toolModelId, voiceId, recording, ...setup }, user) => {
    const changer = await getConnection(user, toolId);
    const { connection, options, voices } = await loadSpeechSetup(user, { ...setup, language: "en", speed: 1 }, [voiceId]);
    const data = await changeVoice(user, { changer, modelId: toolModelId, recording, speaker: connection, voice: voices[0]!, speech: options });
    refresh();
    return { status: "success", message: "Voice changed", data };
  });

const soundSchema = toolSchema.extend({
  prompt: z
    .string()
    .trim()
    .min(1, "Describe the sound first." satisfies TextKey)
    .max(MAX_SOUND_PROMPT, "Keep the description under {maximum} characters." satisfies TextKey),
  seconds: z.number().int().min(SOUND_SECONDS.min).max(SOUND_SECONDS.max),
});

export const makeSoundAction = async (values: unknown): Promise<ActionResult<string>> =>
  runAction(soundSchema, values, "The sound could not be made.", async ({ toolId, toolModelId, ...sound }, user) => {
    const data = await makeSound(user, await getConnection(user, toolId), { ...sound, modelId: toolModelId });
    refresh();
    return { status: "success", message: "Sound ready", data };
  });
