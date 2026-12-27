import type { AppText } from "@/lib/i18n/text";
import { isTextKey } from "@/lib/i18n/text";

const TYPES: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  opus: "audio/ogg",
  flac: "audio/flac",
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mkv: "video/x-matroska",
};

export const mediaType = (name: string) => TYPES[name.split(".").at(-1)?.toLowerCase() ?? ""] ?? "application/octet-stream";
export const isVideo = (name: string) => mediaType(name).startsWith("video/");

interface SharedFile {
  folder: string;
  path: string;
  name: string;
  bytes: number;
}

const LOST: AppText = "The file did not arrive completely. Check the internet on both sides and try again.";

const readProblem = async (response: Response): Promise<AppText> => {
  const { message } = (await response.json().catch(() => ({}))) as { message?: AppText };
  const key = typeof message === "string" ? message : message?.key;
  return message && key && isTextKey(key) ? message : LOST;
};

// Brings a file from the linked computer to this browser, part by part.
export const fetchShared = async (
  { folder, path, name, bytes }: SharedFile,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<{ file: File } | { problem: AppText }> => {
  const parts: ArrayBuffer[] = [];
  let done = 0;
  while (done < bytes) {
    const response = await fetch("/api/computer/file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folder, path, from: done }),
      signal,
    }).catch(() => null);
    if (!response) return { problem: LOST };
    if (!response.ok) return { problem: await readProblem(response) };
    const part = await response.arrayBuffer().catch(() => null);
    // It became shorter while it was read.
    if (!part || part.byteLength === 0) return { problem: LOST };
    parts.push(part);
    done += part.byteLength;
    onProgress(Math.min(100, Math.round((done / bytes) * 100)));
  }
  return { file: new File(parts, name, { type: mediaType(name) }) };
};
