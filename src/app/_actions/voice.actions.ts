"use server";

import { refresh } from "next/cache";
import { LANGUAGE_CODES } from "@/lib/languages";
import { runAction, runFormAction } from "@/lib/runAction";
import { uploadedFile } from "@/lib/uploadedFile";
import { z } from "@/lib/zod";
import { getConnection } from "@/services/connections.services";
import { providerMethod } from "@/services/providers";
import type { ActionResult, ClonedVoice } from "@/types/tts.types";

const cloneSchema = z.object({
  connectionId: z.uuid("Choose an API first."),
  name: z.string().trim().min(1, "Give the voice a name.").max(60, "Keep the name under 60 characters."),
  language: z.enum(LANGUAGE_CODES),
  clip: uploadedFile(),
  consentClip: uploadedFile().optional(),
  hasConsent: z.literal("on", { error: "Confirm that you may clone this voice." }),
});

export const cloneVoiceAction = async (form: FormData): Promise<ActionResult<ClonedVoice>> =>
  runFormAction(cloneSchema, form, "The voice could not be cloned.", async ({ connectionId, ...input }, user) => {
    const connection = await getConnection(user, connectionId);
    const { id, isReady } = await providerMethod(connection, "cloneVoice")(connection, input);
    refresh();
    return {
      status: "success",
      message: isReady ? `${input.name} is ready to use` : `${input.name} is being prepared`,
      data: { id, name: input.name, isReady, connectionId },
    };
  });

const deleteSchema = z.object({ connectionId: z.uuid(), voiceId: z.string().min(1) });

export const deleteVoiceAction = async (values: unknown): Promise<ActionResult> =>
  runAction(deleteSchema, values, "The voice could not be deleted.", async ({ connectionId, voiceId }, user) => {
    const connection = await getConnection(user, connectionId);
    await providerMethod(connection, "deleteVoice")(connection, voiceId);
    refresh();
    return { status: "success", message: "Voice deleted" };
  });

const transcribeSchema = z.object({ connectionId: z.uuid("Choose an API first."), language: z.enum(LANGUAGE_CODES), audio: uploadedFile() });

export const transcribeAction = async (form: FormData): Promise<ActionResult<string>> =>
  runFormAction(transcribeSchema, form, "The audio could not be turned into text.", async ({ connectionId, ...input }, user) => {
    const connection = await getConnection(user, connectionId);
    const text = await providerMethod(connection, "transcribe")(connection, input);
    return { status: "success", message: text ? "Text ready" : "No speech was found in that audio", data: text };
  });
