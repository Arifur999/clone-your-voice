"use server";

import { refresh } from "next/cache";
import { LISTENING_MODELS, LOCAL_MODELS } from "@/lib/local/models";
import { runAction } from "@/lib/runAction";
import { z } from "@/lib/zod";
import { downloadListeningModel, downloadModel, startUsingModel } from "@/services/localStudio.services";
import type { ActionResult } from "@/types/tts.types";

// Only the models that the page shows, never any other name.
const modelId = z.enum(LOCAL_MODELS.map(({ id }) => id));
const listeningId = z.enum(Object.values(LISTENING_MODELS).map(({ id }) => id));

export const downloadModelAction = async (id: string): Promise<ActionResult> =>
  runAction(modelId, id, "The download could not be started.", async (model, user) => {
    await downloadModel(user, model);
    refresh();
    return { status: "success", message: "Download started" };
  });

export const downloadListeningModelAction = async (id: string): Promise<ActionResult> =>
  runAction(listeningId, id, "The download could not be started.", async (model, user) => {
    await downloadListeningModel(user, model);
    refresh();
    return { status: "success", message: "Download started" };
  });

export const chooseModelAction = async (id: string): Promise<ActionResult> =>
  runAction(modelId, id, "The model could not be chosen.", async (model, user) => {
    await startUsingModel(user, model);
    refresh();
    return { status: "success", message: "Ready. This model is now in the lists of every page." };
  });
