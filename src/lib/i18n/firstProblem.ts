import type { z } from "@/lib/zod";
import { isTextKey, type AppText } from "./text";

// What is wrong with a form, from the first check that failed. A schema names a text of the
// dictionary, and the check itself knows its {minimum}, {maximum} or `params`.
export const firstProblem = (error: z.ZodError): AppText => {
  const [issue] = error.issues;
  if (!issue || !isTextKey(issue.message)) return "Check the form and try again.";
  const { minimum, maximum, params } = issue as { minimum?: number; maximum?: number; params?: object };
  return { key: issue.message, values: { minimum, maximum, ...params } } as AppText;
};
