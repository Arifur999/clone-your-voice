"use server";

import { refresh } from "next/cache";
import type { TextKey } from "@/lib/i18n/text";
import { PROVIDER_IDS, PROVIDERS } from "@/lib/providers/catalog";
import { runAction } from "@/lib/runAction";
import { z } from "@/lib/zod";
import { deleteConnection, saveConnection } from "@/services/connections.services";
import type { ActionResult } from "@/types/tts.types";

// "a, b\nc" -> ["a", "b", "c"]
const nameList = z.string().transform((text) => [...new Set(text.split(/[,\n]/).map((name) => name.trim()).filter(Boolean))]);

const connectionSchema = z
  .object({
    id: z.uuid().optional(),
    provider: z.enum(PROVIDER_IDS),
    name: z.string().trim().min(1, "Give this API a name." satisfies TextKey).max(60, "Keep the name under {maximum} characters." satisfies TextKey),
    baseUrl: z.url({ protocol: /^https?$/, error: "The base URL must start with https:// or http://." satisfies TextKey }),
    // Header values cannot hold spaces or line breaks, which sneak in when copying.
    apiKey: z.string().trim().regex(/^\S*$/, "The API key cannot contain spaces." satisfies TextKey),
    models: nameList,
    voices: z.string().default("").pipe(nameList),
    transcribeModel: z.string().trim().default(""),
    translateModel: z.string().trim().default(""),
  })
  .refine(({ provider, id, apiKey }) => !PROVIDERS[provider].needsKey || id || apiKey, "Paste the API key first." satisfies TextKey)
  .refine(({ provider, models }) => !PROVIDERS[provider].isCustom || models.length > 0, "Add at least one model name." satisfies TextKey)
  .refine(({ provider, voices }) => !PROVIDERS[provider].isCustom || voices.length > 0, "Add at least one voice name." satisfies TextKey);

export const saveConnectionAction = async (values: unknown): Promise<ActionResult> =>
  runAction(connectionSchema, values, "The API could not be saved.", async (input, user) => {
    await saveConnection(user, input);
    refresh();
    return { status: "success", message: { key: "{name} works and is saved", values: { name: input.name } } };
  });

export const deleteConnectionAction = async (id: string): Promise<ActionResult> =>
  runAction(z.uuid(), id, "The API could not be removed.", async (connectionId, user) => {
    await deleteConnection(user, connectionId);
    refresh();
    return { status: "success", message: "API removed" };
  });
