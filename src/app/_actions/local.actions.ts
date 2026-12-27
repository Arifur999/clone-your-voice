"use server";

import { refresh } from "next/cache";
import { LISTENING_MODELS, LOCAL_MODELS } from "@/lib/local/models";
import { runAction } from "@/lib/runAction";
import { z } from "@/lib/zod";
import { cancelModel, cancelWeights, deleteModel, deleteWeights, downloadModel, downloadWeights, startListeningWith, startUsingModel } from "@/services/localStudio.services";
import type { ActionResult } from "@/types/tts.types";

// Only the models that the page shows, never any other name.
const modelId = z.enum(LOCAL_MODELS.map(({ id }) => id));
const listeningId = z.enum(Object.values(LISTENING_MODELS).map(({ id }) => id));
// Its name on Hugging Face, such as "maker/model" or "maker/model:part". It becomes part of an
// address. VoiceStudio refuses what is not in its own list.
const weightsId = z
  .string()
  .max(200)
  .regex(/^[\w-][\w.-]*\/[\w-][\w.:-]*$/)
  .refine((id) => !id.includes(".."));
// Set when the user agreed to its terms with the same click.
const agreedTo = z.string().min(1).max(200).optional();
const modelStart = z.object({ id: modelId, agreedTo });
const weightsStart = z.object({ id: weightsId, agreedTo });

const DOWNLOAD_FAILED = "The download could not be started.";
const CANCEL_FAILED = "The download could not be cancelled.";
const DELETE_FAILED = "The model could not be deleted.";

const show = (message: "Download started" | "Download cancelled" | "Model deleted"): ActionResult => {
  refresh();
  return { status: "success", message };
};

export const downloadModelAction = async (id: string, agreedTo?: string): Promise<ActionResult> =>
  runAction(modelStart, { id, agreedTo }, DOWNLOAD_FAILED, async (model, user) => {
    await downloadModel(user, model.id, model.agreedTo);
    return show("Download started");
  });

export const cancelModelAction = async (id: string): Promise<ActionResult> =>
  runAction(modelId, id, CANCEL_FAILED, async (model, user) => {
    await cancelModel(user, model);
    return show("Download cancelled");
  });

export const deleteModelAction = async (id: string): Promise<ActionResult> =>
  runAction(modelId, id, DELETE_FAILED, async (model, user) => {
    await deleteModel(user, model);
    return show("Model deleted");
  });

export const downloadWeightsAction = async (id: string, agreedTo?: string): Promise<ActionResult> =>
  runAction(weightsStart, { id, agreedTo }, DOWNLOAD_FAILED, async (weights, user) => {
    await downloadWeights(user, weights.id, weights.agreedTo);
    return show("Download started");
  });

export const cancelWeightsAction = async (id: string): Promise<ActionResult> =>
  runAction(weightsId, id, CANCEL_FAILED, async (weights, user) => {
    await cancelWeights(user, weights);
    return show("Download cancelled");
  });

export const deleteWeightsAction = async (id: string): Promise<ActionResult> =>
  runAction(weightsId, id, DELETE_FAILED, async (weights, user) => {
    await deleteWeights(user, weights);
    return show("Model deleted");
  });

export const chooseListeningModelAction = async (id: string): Promise<ActionResult> =>
  runAction(listeningId, id, "The model could not be chosen.", async (model, user) => {
    await startListeningWith(user, model);
    return { status: "success", message: "Ready. Your samples are now read with this model." };
  });

export const chooseModelAction = async (id: string, agreedTo?: string): Promise<ActionResult> =>
  runAction(modelStart, { id, agreedTo }, "The model could not be chosen.", async (model, user) => {
    await startUsingModel(user, model.id, model.agreedTo);
    refresh();
    return { status: "success", message: "Ready. This model is now in the lists of every page." };
  });
