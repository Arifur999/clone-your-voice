"use server";

import { redirect } from "next/navigation";
import { startSession } from "@/lib/auth";
import { isRepeatedRight, newPasswordFields, NOT_THE_SAME } from "@/lib/password";
import { userNameSchema } from "@/lib/userName";
import { z } from "@/lib/zod";
import { getSettings } from "@/services/settings.services";
import { getVisitor, takeTry } from "@/services/throttle.services";
import { createAccount } from "@/services/users.services";

const signUpSchema = z.object({ name: userNameSchema, ...newPasswordFields }).refine(isRepeatedRight, NOT_THE_SAME);

const PROBLEMS = {
  taken: "That name is taken. Choose another.",
  full: "This app has as many accounts as it can hold.",
};

// Resolves to an error message. Success signs the user in and redirects instead.
export const signUpAction = async (_previous: string | null, formData: FormData): Promise<string | null> => {
  const { data, error } = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!data) return error.issues[0]?.message ?? "Check the form and try again.";
  if (!(await getSettings()).isSignUpOpen) return "New accounts are closed. Ask the owner for an invite link.";
  if (!(await takeTry("signUp", await getVisitor()))) return "Too many new accounts from here today. Try again tomorrow.";

  const user = await createAccount(data.name, data.password);
  if (typeof user === "string") return PROBLEMS[user];
  await startSession(user);
  redirect("/");
};
