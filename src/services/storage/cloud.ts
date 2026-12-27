import "server-only";
import { neon } from "@neondatabase/serverless";
import { getEnv } from "@/env";
import { checkBlobs, linkToBlob, readBlob, removeBlobFolder, removeBlobs, saveBlob } from "./blobs";
import { createDocuments, type RunQuery } from "./documents";
import type { Storage } from "./storage.types";

// Vercel has no disk that lasts, so there the JSON is in Postgres and the media in Vercel Blob.

const query: RunQuery = async (text, values) => neon(getEnv().DATABASE_URL!, { fetchOptions: { cache: "no-store" } }).query(text, values);
const documents = createDocuments(query);

export const cloudStorage: Storage = {
  ...documents,
  saveFile: saveBlob,
  async readFile(key) {
    const data = await readBlob(key);
    return data && Buffer.from(data);
  },
  serveFile: async (key, _request, downloadName) => linkToBlob(key, downloadName !== null),

  async remove(...keys) {
    await documents.remove(...keys);
    await removeBlobs(keys.filter((key) => !key.endsWith(".json")));
  },

  async removeFolder(folder) {
    await documents.removeFolder(folder);
    await removeBlobFolder(folder);
  },

  async check() {
    await Promise.all([documents.readJson("settings.json"), checkBlobs()]);
  },
};
