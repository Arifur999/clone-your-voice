import type { TextKey } from "./i18n/text";
import { z } from "./zod";

export const MAX_NAME_LENGTH = 60;

export const userNameSchema = z
  .string()
  .trim()
  .min(1, "Write a name first." satisfies TextKey)
  .max(MAX_NAME_LENGTH, "Keep the name under {maximum} characters." satisfies TextKey);
