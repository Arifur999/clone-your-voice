"use server";

import { redirect } from "next/navigation";
import { startSession } from "@/lib/auth";
import type { AppText } from "@/lib/i18n/text";
import { NEXT_PAGE, toNextPage } from "@/lib/nextPage";
import { PASSWORD_LENGTH } from "@/lib/password";
import { AGREE_PAGE } from "@/lib/terms";
import { toLoginName } from "@/lib/userName";
import { z } from "@/lib/zod";
import { forgetTries, getVisitor, takeTry } from "@/services/throttle.services";
import { checkLogin } from "@/services/users.services";

const loginSchema = z.object({ name: z.string().max(60).transform(toLoginName), password: z.string().max(PASSWORD_LENGTH.max) });

const WRONG: AppText = "That name or password is not right. If you forgot the password, ask the owner of this app for a new link.";

// Resolves to what went wrong. Success redirects instead.
export const loginAction = async (_previous: AppText | null, formData: FormData): Promise<AppText | null> => {
  const { data } = loginSchema.safeParse(Object.fromEntries(formData));
  if (!data) return WRONG;
  const who = `${await getVisitor()} ${data.name}`;
  if (!(await takeTry("login", who))) return "Too many wrong passwords. Wait a minute, then try again.";

  const user = await checkLogin(data.name, data.password);
  if (!user) return WRONG;

  await forgetTries("login", who);
  await startSession(user);
  const next = toNextPage(formData.get(NEXT_PAGE));
  redirect(user.mustAgree ? `${AGREE_PAGE}?${NEXT_PAGE}=${encodeURIComponent(next)}` : next);
};
