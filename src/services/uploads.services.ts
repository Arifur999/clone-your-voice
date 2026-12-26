import "server-only";
import { randomUUID } from "node:crypto";
import { MAX_VIDEO_BYTES } from "@/lib/limits";
import { UPLOAD_FIELD } from "@/lib/uploadField";
import { z } from "@/lib/zod";
import type { User } from "@/types/user.types";
import { assertRoom, recordSave } from "./budget.services";
import { ProviderError } from "./providers/http";
import { createUploadLink, readBlob } from "./storage/blobs";
import { userKey } from "./userFolder";

// Vercel cuts off requests over 4.5 MB. There the browser sends a big file to Blob first, and
// the form only says which one it is. lib/sendForm.ts is the browser's half.

const uploadKey = (user: User, id: string) => userKey(user, "uploads", z.uuid().parse(id));

export const startUpload = async (user: User) => {
  await assertRoom(user);
  const id = randomUUID();
  const url = await createUploadLink(uploadKey(user, id), MAX_VIDEO_BYTES);
  // Counts double, because Blob counts the automatic deletion too. It is gone in a day or two,
  // so it does not use up the user's space.
  await recordSave(user, { files: 2, bytes: 0 });
  return { id, url };
};

const uploadSchema = z.object({ id: z.uuid(), name: z.string().max(300), type: z.string().max(100) });

const readUpload = async (user: User, value: FormDataEntryValue) => {
  const { id, name, type } = uploadSchema.parse(JSON.parse(String(value)));
  const data = await readBlob(uploadKey(user, id));
  if (!data) throw new ProviderError("The uploaded file is no longer there. Choose it again.");
  return new File([data], name, { type });
};

// The values of a form, with every uploaded file back in its place.
export const readForm = async (user: User, form: FormData) => {
  const entries = await Promise.all(
    [...form].map(async ([name, value]) =>
      name.startsWith(UPLOAD_FIELD) ? [name.slice(UPLOAD_FIELD.length), await readUpload(user, value)] : [name, value],
    ),
  );
  return Object.fromEntries(entries) as Record<string, FormDataEntryValue>;
};
