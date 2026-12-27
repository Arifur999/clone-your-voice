import type { TextKey } from "./i18n/text";
import { z } from "./zod";

export const MAX_NAME_LENGTH = 60;

// Names are compared without capitals, because people type them at the login.
export const toLoginName = (name: string) => name.normalize("NFC").trim().toLowerCase();

export const userNameSchema = z
  .string()
  .trim()
  .min(1, "Write a name first." satisfies TextKey)
  .max(MAX_NAME_LENGTH, "Keep the name under {maximum} characters." satisfies TextKey);
