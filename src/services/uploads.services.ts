import "server-only";
import { randomUUID } from "node:crypto";
import type { AppText } from "@/lib/i18n/text";
import { IS_CLOUD, MAX_VIDEO_BYTES } from "@/lib/limits";
import { UPLOAD_FIELD } from "@/lib/uploadField";
import { z } from "@/lib/zod";
import type { User } from "@/types/user.types";
import { assertRoom, recordSave } from "./budget.services";
import { ProviderError } from "./providers/http";
import { storage } from "./storage";
import { createUploadLink } from "./storage/blobs";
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

export const UPLOAD_GONE: AppText = "The uploaded file is no longer there. Choose it again.";

// Files that are already saved do not have to be saved again.
const savedIds = new WeakMap<File, string>();

export const openUpload = async (user: User, id: string, name = "", type = "") => {
  const data = await storage.readFile(uploadKey(user, id));
  if (!data) throw new ProviderError(UPLOAD_GONE);
  const file = new File([new Uint8Array(data)], name, { type });
  savedIds.set(file, id);
  return file;
};

// Keeps a file for work that goes on after this request, and answers how to open it again.
export const keepUpload = async (user: User, file: File): Promise<string> => {
  const saved = savedIds.get(file);
  if (saved) return saved;
  if (!IS_CLOUD) {
    const id = randomUUID();
    await storage.saveFile(uploadKey(user, id), Buffer.from(await file.arrayBuffer()));
    return id;
  }
  // The same way as from the browser, so that Blob deletes it by itself.
  const { id, url } = await startUpload(user);
  const response = await fetch(url, { method: "PUT", body: file });
  if (!response.ok) throw new Error(`Blob refused an upload: ${response.status}`);
  return id;
};

export const dropUpload = async (user: User, id: string) => {
  // There the browser may still want to use it, and it goes away by itself.
  if (!IS_CLOUD) await storage.remove(uploadKey(user, id));
};

const uploadSchema = z.object({ id: z.uuid(), name: z.string().max(300), type: z.string().max(100) });

const readUpload = async (user: User, value: FormDataEntryValue) => {
  const { id, name, type } = uploadSchema.parse(JSON.parse(String(value)));
  return openUpload(user, id, name, type);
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
