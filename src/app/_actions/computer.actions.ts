"use server";

import { refresh } from "next/cache";
import { runAction } from "@/lib/runAction";
import { z } from "@/lib/zod";
import { cancelSpeech, findWaiting, readQueue } from "@/services/computerSpeech.services";
import { createLinkCode, getComputer, unlinkComputer, wakeComputer } from "@/services/linkedComputer.services";
import type { ActionResult } from "@/types/tts.types";

export const createLinkCodeAction = async (): Promise<ActionResult<{ code: string; until: number }>> =>
  runAction(z.undefined(), undefined, "The code could not be made.", async (_, user) => ({
    status: "success",
    message: "Type this code into the helper",
    data: await createLinkCode(user),
  }));

export const unlinkComputerAction = async (): Promise<ActionResult> =>
  runAction(z.undefined(), undefined, "The computer could not be disconnected.", async (_, user) => {
    await unlinkComputer(user);
    refresh();
    return { status: "success", message: "Computer disconnected" };
  });

export const powerStudioAction = async (command: string): Promise<ActionResult> =>
  runAction(z.enum(["start", "stop"]), command, "The computer could not be asked.", async (wanted, user) => {
    await getComputer(user);
    if (wanted === "stop" && findWaiting(await readQueue(user))) {
      return { status: "error", message: "Your computer is still making audio. Wait for it, or cancel it first." };
    }
    await wakeComputer(user, wanted);
    refresh();
    return { status: "success", message: wanted === "start" ? "VoiceStudio is starting" : "VoiceStudio is closing" };
  });

export const cancelSpeechAction = async (id: string): Promise<ActionResult> =>
  runAction(z.uuid(), id, "The text could not be removed.", async (jobId, user) => {
    await cancelSpeech(user, jobId);
    refresh();
    return { status: "success", message: "Removed" };
  });
