"use server";

import { redirect } from "next/navigation";
import { agreeSchema } from "@/lib/agreeField";
import { startSession } from "@/lib/auth";
import { firstProblem } from "@/lib/i18n/firstProblem";
import type { AppText } from "@/lib/i18n/text";
import { isRepeatedRight, newPasswordFields, NOT_THE_SAME } from "@/lib/password";
import { userNameSchema } from "@/lib/userName";
import { z } from "@/lib/zod";
import { getSettings } from "@/services/settings.services";
import { getVisitor, returnTry, takeTry } from "@/services/throttle.services";
import { createAccount } from "@/services/users.services";

const signUpSchema = z.object({ name: userNameSchema, ...newPasswordFields, ...agreeSchema }).refine(isRepeatedRight, NOT_THE_SAME);

const PROBLEMS = {
  taken: "That name is taken. Choose another.",
  full: "This app has as many accounts as it can hold.",
} as const;

// Resolves to what went wrong. Success signs the user in and redirects instead.
export const signUpAction = async (_previous: AppText | null, formData: FormData): Promise<AppText | null> => {
  const { data, error } = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!data) return firstProblem(error);
  if (!(await getSettings()).isSignUpOpen) return "New accounts are closed. Ask the owner for an invite link.";
  const visitor = await getVisitor();
  if (!(await takeTry("signUpForm", visitor))) return "Too many tries. Wait 10 minutes.";
  if (!(await takeTry("signUp", visitor))) return "Too many new accounts from here today. Try again tomorrow.";

  const user = await createAccount(data.name, data.password);
  if (typeof user === "string") {
    await returnTry("signUp", visitor);
    return PROBLEMS[user];
  }
  await startSession(user);
  redirect("/");
};
