import type { TextKey } from "@/lib/i18n/text";
import { MAX_UPLOAD_BYTES } from "@/lib/limits";
import { z } from "@/lib/zod";

export const uploadedFile = (maxBytes = MAX_UPLOAD_BYTES) =>
  z
    .instanceof(File, { error: "Add a file first." satisfies TextKey })
    .refine((file) => file.size > 0, "That file is empty." satisfies TextKey)
    .refine((file) => file.size <= maxBytes, {
      error: "Keep the file under {megabytes} MB." satisfies TextKey,
      params: { megabytes: maxBytes / 1024 / 1024 },
    });
