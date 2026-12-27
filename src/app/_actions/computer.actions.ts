"use server";

import { refresh } from "next/cache";
import { runAction } from "@/lib/runAction";
import { z } from "@/lib/zod";
import { findWaiting, readQueue, removeJob } from "@/services/computerQueue.services";
import { disconnectComputer } from "@/services/computerStudio.services";
import { createLinkCode, getComputer, wakeComputer } from "@/services/linkedComputer.services";
import { listShared, sharedPathSchema } from "@/services/sharedFiles.services";
import type { SharedEntry } from "@/types/computer.types";
import type { ActionResult } from "@/types/tts.types";

export const createLinkCodeAction = async (): Promise<ActionResult<{ code: string; until: number }>> =>
  runAction(z.undefined(), undefined, "The code could not be made.", async (_, user) => ({
    status: "success",
    message: "Type this code into the app on the computer",
    data: await createLinkCode(user),
  }));

export const unlinkComputerAction = async (): Promise<ActionResult> =>
  runAction(z.undefined(), undefined, "The computer could not be disconnected.", async (_, user) => {
    await disconnectComputer(user);
    refresh();
    return { status: "success", message: "Computer disconnected" };
  });

const STUDIO_ANSWERS = { start: "VoiceStudio is starting", stop: "VoiceStudio is closing", open: "VoiceStudio is opening" } as const;

export const setStudioAction = async (command: string): Promise<ActionResult> =>
  runAction(z.enum(["start", "stop", "open"]), command, "The computer could not be asked.", async (wanted, user) => {
    await getComputer(user);
    if (wanted === "stop" && findWaiting(await readQueue(user))) {
      return { status: "error", message: "Your computer is still working for you. Wait for it, or cancel it first." };
    }
    await wakeComputer(user, wanted);
    refresh();
    return { status: "success", message: STUDIO_ANSWERS[wanted] };
  });

export const installStudioAction = async (): Promise<ActionResult> =>
  runAction(z.undefined(), undefined, "The computer could not be asked.", async (_, user) => {
    const { studio, name } = await getComputer(user);
    if (studio !== "missing") return { status: "error", message: { key: "VoiceStudio is already installed on {name}.", values: { name } } };
    await wakeComputer(user, "install");
    refresh();
    return { status: "success", message: "The installation starts" };
  });

export const listSharedAction = async (values: unknown): Promise<ActionResult<{ entries: SharedEntry[]; isCut: boolean }>> =>
  runAction(sharedPathSchema, values, "The folder could not be opened.", async (wanted, user) => ({ status: "success", message: "Done", data: await listShared(user, wanted) }));

export const removeJobAction = async (id: string): Promise<ActionResult> =>
  runAction(z.uuid(), id, "It could not be removed.", async (jobId, user) => {
    await removeJob(user, jobId);
    refresh();
    return { status: "success", message: "Removed" };
  });
