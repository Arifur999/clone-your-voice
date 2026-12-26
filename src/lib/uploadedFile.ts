import { MAX_UPLOAD_BYTES } from "@/lib/limits";
import { z } from "@/lib/zod";

export const uploadedFile = (maxBytes = MAX_UPLOAD_BYTES) =>
  z
    .instanceof(File, { error: "Add a file first." })
    .refine((file) => file.size > 0, "That file is empty.")
    .refine((file) => file.size <= maxBytes, `Keep the file under ${maxBytes / 1024 / 1024} MB.`);
