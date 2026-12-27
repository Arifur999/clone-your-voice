import type { TextKey } from "./i18n/text";
import { z } from "./zod";

// The checkbox under a form, which the browser only sends when it is on.
export const AGREE_FIELD = "agree";
export const agreeSchema = { [AGREE_FIELD]: z.literal("on", "Read the terms and agree to them first." satisfies TextKey) };
