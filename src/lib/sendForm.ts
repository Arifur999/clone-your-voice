import { startUploadAction } from "@/app/_actions/upload.actions";
import type { AppText } from "@/lib/i18n/text";
import type { ActionResult } from "@/types/tts.types";
import { IS_CLOUD } from "./limits";
import { UPLOAD_FIELD } from "./uploadField";

// Below Vercel's limit of 4.5 MB for a whole request, with room for the other fields.
const MAX_DIRECT_BYTES = 4 * 1000 * 1000;

// Dubbing sends the same video twice. The uploaded one is there for at least a day.
const uploads = new WeakMap<File, string>();

// `data` names the uploaded file for the server.
const upload = async (file: File): Promise<{ data: string } | { problem: AppText }> => {
  const done = uploads.get(file);
  if (done) return { data: done };

  const start = await startUploadAction();
  if (!start.data) return { problem: start.message };
  const response = await fetch(start.data.url, { method: "PUT", body: file }).catch(() => null);
  if (!response?.ok) return { problem: "The file could not be uploaded. Check your internet connection and try again." };

  const data = JSON.stringify({ id: start.data.id, name: file.name, type: file.type });
  uploads.set(file, data);
  return { data };
};

// Runs an action with a form that holds files. See uploads.services.ts.
export const sendForm = async <T>(action: (form: FormData) => Promise<ActionResult<T>>, form: FormData): Promise<ActionResult<T>> => {
  const files = [...form].filter((entry): entry is [string, File] => entry[1] instanceof File);
  const isSmall = files.reduce((bytes, [, file]) => bytes + file.size, 0) <= MAX_DIRECT_BYTES;
  if (!IS_CLOUD || isSmall) return action(form);

  for (const [name, file] of files) {
    const uploaded = await upload(file);
    if ("problem" in uploaded) return { status: "error", message: uploaded.problem };
    form.delete(name);
    form.set(`${UPLOAD_FIELD}${name}`, uploaded.data);
  }
  return action(form);
};
