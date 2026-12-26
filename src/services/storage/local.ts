import "server-only";
import { createReadStream } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { getEnv } from "@/env";
import { parseByteRange } from "@/lib/byteRange";
import { logger } from "@/lib/logger";
import { NOT_FOUND, type Storage } from "./storage.types";

// Files in DATA_DIR, for the app on your own computer.

// turbopackIgnore: the folder is only known at run time, so the build must not try to bundle it.
const toPath = (key: string) => path.resolve(/* turbopackIgnore: true */ getEnv().DATA_DIR, key);

const CONTENT_TYPES: Record<string, string> = { ".mp3": "audio/mpeg", ".mp4": "video/mp4" };

const isMissing = (error: unknown) => (error as NodeJS.ErrnoException).code === "ENOENT";

const readJson = async (key: string): Promise<unknown> => {
  try {
    return JSON.parse(await readFile(toPath(key), "utf8"));
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
};

let lastChange: Promise<unknown> = Promise.resolve();

export const localStorage: Storage = {
  readJson,

  // One change at a time, so two people saving at once cannot undo each other.
  async changeJson(key, change) {
    const thisChange = lastChange.then(async () => {
      const next = change(await readJson(key));
      if (next === null) return;
      const file = toPath(key);
      await mkdir(path.dirname(file), { recursive: true });
      // Rename replaces the file in one step, so a crash cannot leave half a file.
      await writeFile(`${file}.tmp`, JSON.stringify(next, null, 2));
      await rename(`${file}.tmp`, file);
    });
    lastChange = thisChange.catch(() => undefined);
    return thisChange;
  },

  async listJson(folder) {
    const names = await readdir(toPath(folder)).catch((error: unknown) => {
      if (isMissing(error)) return [];
      throw error;
    });
    return Promise.all(
      names
        .filter((name) => name.endsWith(".json"))
        .map(async (name) =>
          readJson(`${folder}/${name}`).catch(() => {
            logger.warn("Skipped an unreadable file", { name });
            return null;
          }),
        ),
    );
  },

  async saveFile(key, data) {
    const file = toPath(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
  },

  async serveFile(key, request, downloadName) {
    const file = toPath(key);
    const details = await stat(file).catch(() => null);
    if (!details) return NOT_FOUND();

    const range = parseByteRange(request.headers.get("range"), details.size);
    if (range === "invalid") {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${details.size}` } });
    }
    const { start, end } = range ?? { start: 0, end: details.size - 1 };
    const headers = new Headers({
      "Content-Type": CONTENT_TYPES[path.extname(key)] ?? "application/octet-stream",
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
      // A saved file never changes, but it is private to the signed-in user.
      "Cache-Control": "private, max-age=86400",
    });
    if (range) headers.set("Content-Range", `bytes ${start}-${end}/${details.size}`);
    if (downloadName) headers.set("Content-Disposition", `attachment; filename="${downloadName}"`);

    const stream = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(stream, { status: range ? 206 : 200, headers });
  },

  async remove(...keys) {
    for (const key of keys) await rm(toPath(key), { force: true });
  },

  async removeFolder(folder) {
    await rm(toPath(folder), { recursive: true, force: true });
  },

  async check() {
    await mkdir(toPath("."), { recursive: true });
  },
};
