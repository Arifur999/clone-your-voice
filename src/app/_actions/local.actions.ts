"use server";

import { refresh } from "next/cache";
import { LISTENING_MODELS, LOCAL_MODELS } from "@/lib/local/models";
import { runAction } from "@/lib/runAction";
import { z } from "@/lib/zod";
import { downloadListeningModel, downloadModel, startUsingModel } from "@/services/localStudio.services";
import type { ActionResult } from "@/types/tts.types";

// Only the models that the page shows, never any other name.
const modelId = z.enum(LOCAL_MODELS.map(({ id }) => id));
// Set when the user agreed to its terms with the same click.
const modelStart = z.object({ model: modelId, agreedTo: z.string().min(1).max(200).optional() });
const listeningId = z.enum(Object.values(LISTENING_MODELS).map(({ id }) => id));

export const downloadModelAction = async (id: string, agreedTo?: string): Promise<ActionResult> =>
  runAction(modelStart, { model: id, agreedTo }, "The download could not be started.", async ({ model, agreedTo }, user) => {
    await downloadModel(user, model, agreedTo);
    refresh();
    return { status: "success", message: "Download started" };
  });

export const downloadListeningModelAction = async (id: string): Promise<ActionResult> =>
  runAction(listeningId, id, "The download could not be started.", async (model, user) => {
    await downloadListeningModel(user, model);
    refresh();
    return { status: "success", message: "Download started" };
  });

export const chooseModelAction = async (id: string, agreedTo?: string): Promise<ActionResult> =>
  runAction(modelStart, { model: id, agreedTo }, "The model could not be chosen.", async ({ model, agreedTo }, user) => {
    await startUsingModel(user, model, agreedTo);
    refresh();
    return { status: "success", message: "Ready. This model is now in the lists of every page." };
  });
