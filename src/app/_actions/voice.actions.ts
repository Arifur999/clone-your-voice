"use server";

import { refresh } from "next/cache";
import type { TextKey } from "@/lib/i18n/text";
import { LANGUAGE_CODES } from "@/lib/languages";
import { MAX_TEXT_LENGTH } from "@/lib/limits";
import { runAction, runFormAction } from "@/lib/runAction";
import { uploadedFile } from "@/lib/uploadedFile";
import { z } from "@/lib/zod";
import { removeVoice } from "@/services/computerLists.services";
import { correctText, queueText } from "@/services/computerReadings.services";
import { forgetNewVoice, queueClone } from "@/services/computerSpeech.services";
import { getSpeaker } from "@/services/computerStudio.services";
import { getConnection } from "@/services/connections.services";
import { ProviderError, providerMethod } from "@/services/providers";
import { deleteSample, readSample, saveSample } from "@/services/samples.services";
import { forgetVoice, saveVoice } from "@/services/savedVoices.services";
import { loadSpeechSetup, speechSetupSchema } from "@/services/speechSetup.services";
import type { ActionResult, ClonedVoice } from "@/types/tts.types";
import type { User } from "@/types/user.types";

const voiceName = z
  .string()
  .trim()
  .min(1, "Give the voice a name." satisfies TextKey)
  .max(60, "Keep the name under {maximum} characters." satisfies TextKey);

const hasConsent = z.literal("on", { error: "Confirm that you may clone this voice." satisfies TextKey });

export const saveSampleAction = async (form: FormData): Promise<ActionResult<string>> =>
  runFormAction(z.object({ name: voiceName, clip: uploadedFile(), hasConsent }), form, "The voice sample could not be saved.", async ({ name, clip }, user) => {
    const id = await saveSample(user, { name, clip });
    refresh();
    return { status: "success", message: "Voice saved", data: id };
  });

export const deleteSampleAction = async (id: string): Promise<ActionResult> =>
  runAction(z.uuid(), id, "The voice sample could not be deleted.", async (sampleId, user) => {
    await deleteSample(user, sampleId);
    refresh();
    return { status: "success", message: "Voice sample deleted" };
  });

// The voice comes as a new recording, or as a sample that the user kept.
const cloneSourceSchema = z.object({ name: voiceName, clip: uploadedFile().optional(), sampleId: z.uuid().optional(), hasConsent });

const readSource = async (user: User, { name, clip, sampleId }: Pick<z.output<typeof cloneSourceSchema>, "name" | "clip" | "sampleId">) => {
  if (sampleId) return { ...(await readSample(user, sampleId)), sampleId };
  if (!clip) throw new ProviderError("Upload or record a voice sample first.");
  return { name, clip, sampleId: null };
};

const cloneSchema = cloneSourceSchema.extend({
  connectionId: z.uuid("Choose an API first." satisfies TextKey),
  language: z.enum(LANGUAGE_CODES),
  consentClip: uploadedFile().optional(),
});

export const cloneVoiceAction = async (form: FormData): Promise<ActionResult<ClonedVoice>> =>
  runFormAction(cloneSchema, form, "The voice could not be cloned.", async ({ connectionId, language, consentClip, ...source }, user) => {
    const connection = await getConnection(user, connectionId);
    const { name, clip, sampleId } = await readSource(user, source);
    const { id, isReady } = await providerMethod(connection, "cloneVoice")(connection, { name, clip, language, consentClip });
    // The clone is paid for, so it is not lost when this goes wrong.
    if (sampleId) await saveVoice(user, { provider: connection.provider, voiceId: id, name, sampleId }).catch(() => undefined);
    refresh();
    return {
      status: "success",
      message: { key: isReady ? "{name} is ready to use" : "{name} is being prepared", values: { name } },
      data: { id, name, isReady, connectionId },
    };
  });

const computerCloneSchema = speechSetupSchema.extend({
  ...cloneSourceSchema.shape,
  // Without a text only the voice is made.
  text: z.string().trim().max(MAX_TEXT_LENGTH, "Keep the text under {maximum} characters." satisfies TextKey),
});

// A linked computer makes the voice and speaks the text by itself, also when the page is closed.
export const cloneOnComputerAction = async (form: FormData): Promise<ActionResult> =>
  runFormAction(computerCloneSchema, form, "The voice could not be cloned.", async ({ text, connectionId, modelId, language, speed, ...source }, user) => {
    const { connection, options, tempo } = await loadSpeechSetup(user, { connectionId, modelId, language, speed }, []);
    if (!connection.relay) return { status: "error", message: "No computer is linked. Link one on the page On your computer." };
    await queueClone(user, { connection, options, tempo, text, ...(await readSource(user, source)) });
    refresh();
    return { status: "success", message: "Sent to your computer. The voice appears below when it is ready." };
  });

const voiceSchema = z.object({ connectionId: z.uuid(), voiceId: z.string().min(1).max(200) });

export const saveVoiceAction = async (values: unknown): Promise<ActionResult> =>
  runAction(voiceSchema.extend({ name: voiceName }), values, "The voice could not be saved.", async ({ connectionId, ...voice }, user) => {
    const { provider, relay } = await getSpeaker(user, connectionId);
    await saveVoice(user, { ...voice, provider });
    if (relay) await forgetNewVoice(user, voice.voiceId);
    refresh();
    return { status: "success", message: "Voice saved" };
  });

export const forgetVoiceAction = async (values: unknown): Promise<ActionResult> =>
  runAction(voiceSchema, values, "The voice could not be saved.", async ({ connectionId, voiceId }, user) => {
    const { provider } = await getSpeaker(user, connectionId);
    await forgetVoice(user, { provider, voiceId });
    refresh();
    return { status: "success", message: "Removed from saved voices" };
  });

export const deleteVoiceAction = async (values: unknown): Promise<ActionResult> =>
  runAction(voiceSchema, values, "The voice could not be deleted.", async ({ connectionId, voiceId }, user) => {
    const connection = await getSpeaker(user, connectionId);
    await providerMethod(connection, "deleteVoice")(connection, voiceId);
    await forgetVoice(user, { provider: connection.provider, voiceId });
    if (connection.relay) {
      await removeVoice(user, voiceId);
      await forgetNewVoice(user, voiceId);
    }
    refresh();
    return { status: "success", message: "Voice deleted" };
  });

const transcribeSchema = z.object({ connectionId: z.uuid("Choose an API first." satisfies TextKey), language: z.enum(LANGUAGE_CODES), audio: uploadedFile() });

export const transcribeAction = async (form: FormData): Promise<ActionResult<string>> =>
  runFormAction(transcribeSchema, form, "The audio could not be turned into text.", async ({ connectionId, ...input }, user) => {
    const connection = await getSpeaker(user, connectionId);
    if (connection.relay) {
      await queueText(user, { connection, recording: input.audio, language: input.language });
      refresh();
      return { status: "success", message: "Sent to your computer. The text appears below when it is ready." };
    }
    const text = await providerMethod(connection, "transcribe")(connection, input);
    return { status: "success", message: text ? "Text ready" : "No speech was found in that audio", data: text };
  });

export const correctTextAction = async (values: unknown): Promise<ActionResult> =>
  runAction(z.object({ id: z.uuid(), text: z.string().max(500_000) }), values, "The text could not be saved.", async ({ id, text }, user) => {
    await correctText(user, id, text);
    return { status: "success", message: "Saved" };
  });
