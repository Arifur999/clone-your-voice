"use server";

import { redirect } from "next/navigation";
import { agreeSchema } from "@/lib/agreeField";
import { requireUser } from "@/lib/auth";
import { firstProblem } from "@/lib/i18n/firstProblem";
import type { AppText } from "@/lib/i18n/text";
import { NEXT_PAGE, toNextPage } from "@/lib/nextPage";
import { z } from "@/lib/zod";
import { agreeToTerms } from "@/services/users.services";

// Resolves to what went wrong. Success redirects instead.
export const agreeAction = async (_previous: AppText | null, formData: FormData): Promise<AppText | null> => {
  const user = await requireUser();
  const { error } = z.object(agreeSchema).safeParse(Object.fromEntries(formData));
  if (error) return firstProblem(error);
  await agreeToTerms(user);
  redirect(toNextPage(formData.get(NEXT_PAGE)));
};
