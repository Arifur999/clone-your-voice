"use server";

import { redirect } from "next/navigation";
import { startSession } from "@/lib/auth";
import { PASSWORD_LENGTH } from "@/lib/password";
import { z } from "@/lib/zod";
import { forgetTries, getVisitor, takeTry } from "@/services/throttle.services";
import { checkLogin, toLoginName } from "@/services/users.services";

const loginSchema = z.object({ name: z.string().max(60).transform(toLoginName), password: z.string().max(PASSWORD_LENGTH.max) });

const WRONG = "That name or password is not right.";

// Resolves to an error message. Success redirects instead.
export const loginAction = async (_previous: string | null, formData: FormData): Promise<string | null> => {
  const { data } = loginSchema.safeParse(Object.fromEntries(formData));
  if (!data) return WRONG;
  const who = `${await getVisitor()} ${data.name}`;
  if (!(await takeTry("login", who))) return "Too many wrong passwords. Wait a minute, then try again.";

  const user = await checkLogin(data.name, data.password);
  if (!user) return WRONG;

  await forgetTries("login", who);
  await startSession(user);
  redirect("/");
};
