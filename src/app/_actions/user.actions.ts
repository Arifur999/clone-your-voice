"use server";

import { refresh } from "next/cache";
import { failure, runAction } from "@/lib/runAction";
import { userNameSchema } from "@/lib/userName";
import { z } from "@/lib/zod";
import { setSignUpOpen } from "@/services/settings.services";
import { addUser, removeUser, renewInvite } from "@/services/users.services";
import type { ActionResult } from "@/types/tts.types";

const runOwnerAction = async <S extends z.ZodType, T>(
  schema: S,
  values: unknown,
  fallback: Parameters<typeof runAction>[2],
  run: (input: z.output<S>) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> =>
  runAction(schema, values, fallback, async (input, user) => (user.isOwner ? run(input) : failure("Only the owner of this app can do that.")));

// Both resolve to the token of the new invite link.
export const addUserAction = async (name: string): Promise<ActionResult<string>> =>
  runOwnerAction(userNameSchema, name, "The user could not be added.", async (newName) => {
    const token = await addUser(newName);
    if (!token) return failure("That name is taken. Choose another.");
    refresh();
    return { status: "success", message: { key: "{name} is added", values: { name: newName } }, data: token };
  });

export const renewInviteAction = async (id: string): Promise<ActionResult<string>> =>
  runOwnerAction(z.uuid(), id, "The link could not be made.", async (userId) => {
    const token = await renewInvite(userId);
    if (!token) return failure("That user no longer exists. Reload the page.");
    refresh();
    return { status: "success", message: "New link ready", data: token };
  });

export const removeUserAction = async (id: string): Promise<ActionResult> =>
  runOwnerAction(z.uuid(), id, "The user could not be deleted.", async (userId) => {
    await removeUser(userId);
    refresh();
    return { status: "success", message: "User deleted" };
  });

export const setSignUpOpenAction = async (isOpen: boolean): Promise<ActionResult> =>
  runOwnerAction(z.boolean(), isOpen, "The choice could not be saved.", async (isSignUpOpen) => {
    await setSignUpOpen(isSignUpOpen);
    refresh();
    return { status: "success", message: isSignUpOpen ? "Anyone can make an account now" : "New accounts are closed" };
  });
