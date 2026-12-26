"use server";

import { redirect } from "next/navigation";
import { startSession } from "@/lib/auth";
import { isRepeatedRight, newPasswordFields, NOT_THE_SAME } from "@/lib/password";
import { z } from "@/lib/zod";
import { acceptInvite } from "@/services/users.services";

const inviteSchema = z.object({ token: z.string().max(100), ...newPasswordFields }).refine(isRepeatedRight, NOT_THE_SAME);

// Resolves to an error message. Success signs the user in and redirects instead.
export const acceptInviteAction = async (_previous: string | null, formData: FormData): Promise<string | null> => {
  const { data, error } = inviteSchema.safeParse(Object.fromEntries(formData));
  if (!data) return error.issues[0]?.message ?? "Check the form and try again.";

  const user = await acceptInvite(data.token, data.password);
  if (!user) return "This link no longer works. Ask for a new one.";
  await startSession(user);
  redirect("/");
};
