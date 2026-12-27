"use server";

import { redirect } from "next/navigation";
import { agreeSchema } from "@/lib/agreeField";
import { startSession } from "@/lib/auth";
import { firstProblem } from "@/lib/i18n/firstProblem";
import type { AppText } from "@/lib/i18n/text";
import { isRepeatedRight, newPasswordFields, NOT_THE_SAME } from "@/lib/password";
import { z } from "@/lib/zod";
import { acceptInvite } from "@/services/users.services";

const inviteSchema = z.object({ token: z.string().max(100), ...newPasswordFields, ...agreeSchema }).refine(isRepeatedRight, NOT_THE_SAME);

// Resolves to what went wrong. Success signs the user in and redirects instead.
export const acceptInviteAction = async (_previous: AppText | null, formData: FormData): Promise<AppText | null> => {
  const { data, error } = inviteSchema.safeParse(Object.fromEntries(formData));
  if (!data) return firstProblem(error);

  const user = await acceptInvite(data.token, data.password);
  if (!user) return "This link no longer works. Ask for a new one.";
  await startSession(user);
  redirect("/");
};
